import { Injectable } from '@nestjs/common';
import { BusinessException } from '../common/exceptions/business.exception';
import { CompanySettingsService } from '../settings/company-settings.service';
import { GeoFenceService } from './geo-fence.service';
import { ClockInDto } from './dto/clock-in.dto';
import { ClockOutDto } from './dto/clock-out.dto';

@Injectable()
export class AttendanceLocationService {
  constructor(
    private readonly geoFenceService: GeoFenceService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  /**
   * 統一位置與 Wi-Fi 驗證邏輯。
   * - 外勤打卡：跳過驗證
   * - 公司未設定 wifiSsid：GPS-only 模式（向下相容）
   * - 公司已設定 wifiSsid：Wi-Fi 為必要條件，GPS 僅記錄不阻擋
   */
  async validateLocationAndWifi(dto: ClockInDto | ClockOutDto): Promise<{ method: string }> {
    if (dto.isRemote) {
      return { method: dto.method };
    }

    const settings = await this.companySettings.findSettings();

    if (!settings?.wifiSsid) {
      if (dto.method === 'gps') {
        await this.validateGpsFence(dto.lat, dto.lng, dto.accuracy);
      }
      return { method: dto.method };
    }

    if (!dto.wifiSsid || dto.wifiSsid !== settings.wifiSsid) {
      throw new BusinessException('請連接公司 Wi-Fi 後再打卡，或選擇外勤打卡', 'WIFI_REQUIRED');
    }

    return { method: 'wifi' };
  }

  private async validateGpsFence(lat?: number, lng?: number, accuracy?: number): Promise<void> {
    if (lat == null || lng == null) {
      throw new BusinessException('GPS 打卡必須提供座標', 'GPS_COORDS_REQUIRED');
    }

    const settings = await this.companySettings.findSettings();
    if (!settings?.lat || !settings?.lng) return;

    const radius = settings.geoFenceRadius ?? 100;
    const effectiveRadius = accuracy ? radius + accuracy : radius;

    const isInFence = this.geoFenceService.isInsideFence(
      { lat, lng },
      { lat: Number(settings.lat), lng: Number(settings.lng) },
      effectiveRadius,
    );

    if (!isInFence) {
      const distance = this.geoFenceService.getDistanceToCompany(
        { lat, lng },
        { lat: Number(settings.lat), lng: Number(settings.lng) },
      );
      throw new BusinessException(
        `您不在公司範圍內（距離約 ${distance} 公尺，圍欄 ${radius} 公尺），請確認位置後重試，或選擇外勤打卡`,
        'OUT_OF_FENCE',
      );
    }
  }
}
