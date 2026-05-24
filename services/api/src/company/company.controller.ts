import { Controller, Get, Put, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { CompanyService } from './company.service';
import { UpdateCompanySettingsDto } from './dto/update-company-settings.dto';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('company-settings')
export class CompanyController {
  constructor(private readonly service: CompanyService) {}

  @Get()
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '取得公司設定（管理員）' })
  getSettings() {
    return this.service.getSettings();
  }

  @Put()
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '更新公司設定' })
  updateSettings(@Body() dto: UpdateCompanySettingsDto) {
    return this.service.updateSettings(dto);
  }
}

/**
 * APP 用公司資訊 endpoint（所有登入使用者皆可存取）
 * 回傳 GPS 圍欄與 Wi-Fi 設定，供打卡頁判斷位置使用
 */
@ApiTags('company')
@ApiBearerAuth()
@Controller('company')
export class CompanyPublicController {
  constructor(private readonly service: CompanyService) {}

  @Get()
  @ApiOperation({ summary: '取得公司資訊（APP 用，含 GPS 圍欄設定）' })
  getCompanyInfo() {
    return this.service.getPublicSettings();
  }
}
