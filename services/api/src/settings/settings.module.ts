import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompanySettings } from './entities/company-settings.entity';
import { CompanySettingsService } from './company-settings.service';

/**
 * 公司設定模組
 * 提供帶 TTL cache 的設定讀取，避免打卡 / 異常偵測每次重複查 DB。
 */
@Module({
  imports: [TypeOrmModule.forFeature([CompanySettings])],
  providers: [CompanySettingsService],
  exports: [CompanySettingsService],
})
export class SettingsModule {}
