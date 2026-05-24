import { isIP } from 'node:net';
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
   * 統一位置、Wi-Fi 與固定 IP 驗證邏輯。
   * - 外勤打卡：跳過辦公室驗證
   * - 公司設定 clockIpAllowlist：來源 IP 必須符合清單
   * - 公司未設定 wifiSsid：GPS-only 模式（向下相容）
   * - 公司已設定 wifiSsid：Wi-Fi 為必要條件，GPS 僅記錄不阻擋
   */
  async validateLocationAndWifi(
    dto: ClockInDto | ClockOutDto,
    clientIp?: string,
  ): Promise<{ method: string }> {
    if (dto.isRemote) {
      return { method: dto.method };
    }

    const settings = await this.companySettings.findSettings();

    if (settings?.clockIpAllowlist?.trim()) {
      this.validateClockIp(clientIp, settings.clockIpAllowlist);
    }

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

  private validateClockIp(clientIp: string | undefined, allowlist: string): void {
    const normalizedClientIp = this.normalizeIp(clientIp);
    if (!normalizedClientIp) {
      throw new BusinessException(
        '無法取得打卡來源 IP，請改用外勤打卡或聯絡管理員',
        'CLOCK_IP_REQUIRED',
      );
    }

    const entries = allowlist
      .split(/[\s,]+/)
      .map((entry) => entry.trim())
      .filter(Boolean);

    const isAllowed = entries.some((entry) => this.matchesIpEntry(normalizedClientIp, entry));
    if (!isAllowed) {
      throw new BusinessException(
        '目前網路不在允許打卡的固定 IP 清單內，請改用外勤打卡',
        'CLOCK_IP_NOT_ALLOWED',
      );
    }
  }

  private matchesIpEntry(clientIp: string, entry: string): boolean {
    const normalizedEntry = this.normalizeIp(entry);
    if (normalizedEntry && normalizedEntry === clientIp) return true;

    const cidrMatch = entry.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
    if (!cidrMatch || isIP(clientIp) !== 4) return false;

    const baseIp = this.normalizeIp(cidrMatch[1]);
    const prefix = Number(cidrMatch[2]);
    if (!baseIp || prefix < 0 || prefix > 32) return false;

    const client = this.ipv4ToNumber(clientIp);
    const base = this.ipv4ToNumber(baseIp);
    if (client == null || base == null) return false;

    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    return (client & mask) === (base & mask);
  }

  private normalizeIp(value: string | undefined): string | null {
    if (!value) return null;

    const candidate = value
      .split(',')[0]
      ?.trim()
      .replace(/^::ffff:/, '');
    if (!candidate || isIP(candidate) === 0) return null;
    return candidate;
  }

  private ipv4ToNumber(ip: string): number | null {
    const parts = ip.split('.').map((part) => Number(part));
    if (
      parts.length !== 4 ||
      parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
    ) {
      return null;
    }

    return parts.reduce((acc, part) => ((acc << 8) + part) >>> 0, 0);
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
