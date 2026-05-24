import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { CompanyService } from './company.service';
import { CompanyController, CompanyPublicController } from './company.controller';

@Module({
  imports: [SettingsModule],
  controllers: [CompanyController, CompanyPublicController],
  providers: [CompanyService],
  exports: [CompanyService],
})
export class CompanyModule {}
