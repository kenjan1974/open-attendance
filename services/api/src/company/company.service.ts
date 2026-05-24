import { Injectable } from '@nestjs/common';
import { CompanySettings } from '../settings/entities/company-settings.entity';
import { CompanySettingsService } from '../settings/company-settings.service';
import { UpdateCompanySettingsDto } from './dto/update-company-settings.dto';

@Injectable()
export class CompanyService {
  constructor(private readonly settings: CompanySettingsService) {}

  async getSettings(): Promise<Omit<CompanySettings, 'lineChannelSecret'>> {
    const settings = await this.settings.getSettings();
    return this.omitLineChannelSecret(settings);
  }

  async updateSettings(
    dto: UpdateCompanySettingsDto,
  ): Promise<Omit<CompanySettings, 'lineChannelSecret'>> {
    const settings = await this.settings.getSettings();
    Object.assign(settings, dto);
    const saved = await this.settings.saveSettings(settings);
    return this.omitLineChannelSecret(saved);
  }

  /** APP 用：僅回傳打卡頁需要的公開資訊（GPS 圍欄、Wi-Fi） */
  async getPublicSettings() {
    const settings = await this.settings.getSettings();
    return {
      id: settings.id,
      companyName: settings.companyName,
      lat: settings.lat != null ? Number(settings.lat) : null,
      lng: settings.lng != null ? Number(settings.lng) : null,
      geoFenceRadius: settings.geoFenceRadius ?? 100,
      wifiSsid: settings.wifiSsid,
      hasClockIpRestriction: Boolean(settings.clockIpAllowlist?.trim()),
    };
  }

  private omitLineChannelSecret(
    settings: CompanySettings,
  ): Omit<CompanySettings, 'lineChannelSecret'> {
    const result = { ...settings };
    delete (result as Partial<CompanySettings>).lineChannelSecret;
    return result;
  }
}
