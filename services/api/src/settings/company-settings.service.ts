import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompanySettings } from './entities/company-settings.entity';

interface CacheEntry {
  value: CompanySettings;
  expiresAt: number;
}

/**
 * 公司設定服務（含短 TTL cache）
 *
 * 打卡、GPS 圍欄、Wi-Fi SSID、異常偵測等流程每次都會讀公司設定。
 * 為避免每筆打卡產生多筆 DB 查詢，這裡以 process 內 Map cache 維持 TTL。
 *
 * 設定更新時必須呼叫 invalidate() 清除 cache，下一次讀取會重新打 DB。
 */
@Injectable()
export class CompanySettingsService {
  private static readonly TTL_MS = 5 * 60 * 1000; // 5 分鐘
  private cache: CacheEntry | null = null;

  constructor(
    @InjectRepository(CompanySettings)
    private readonly repo: Repository<CompanySettings>,
  ) {}

  /**
   * 取得公司設定（含 lineChannelSecret 等敏感欄位，僅供內部 service 使用）。
   * 設定不存在時拋 NotFoundException。
   */
  async getSettings(): Promise<CompanySettings> {
    const now = Date.now();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.value;
    }

    const settings = await this.repo.findOne({ where: {} });
    if (!settings) throw new NotFoundException('公司設定不存在');

    this.cache = { value: settings, expiresAt: now + CompanySettingsService.TTL_MS };
    return settings;
  }

  /**
   * 設定不存在時回傳 null（給可選依賴用）。
   */
  async findSettings(): Promise<CompanySettings | null> {
    const now = Date.now();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.value;
    }

    const settings = await this.repo.findOne({ where: {} });
    if (settings) {
      this.cache = { value: settings, expiresAt: now + CompanySettingsService.TTL_MS };
    }
    return settings;
  }

  /**
   * 寫回設定，並 invalidate cache。
   */
  async saveSettings(settings: CompanySettings): Promise<CompanySettings> {
    const saved = await this.repo.save(settings);
    this.invalidate();
    return saved;
  }

  /**
   * 強制清除 cache，下次取會重新打 DB。
   */
  invalidate(): void {
    this.cache = null;
  }
}
