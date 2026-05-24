import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * App 端登入失敗時上報的診斷資訊
 *
 * 此端點刻意不需要任何認證，因為使用者連登入都失敗了。
 * 純粹寫進 Logger 供 Azure / Render console log 蒐集。
 */
export class LoginErrorDto {
  @ApiProperty({ enum: ['line', 'google', 'apple', 'password'], description: '登入方式' })
  @IsIn(['line', 'google', 'apple', 'password'])
  provider: 'line' | 'google' | 'apple' | 'password';

  @ApiProperty({ enum: ['sdk', 'api', 'unknown'], description: '失敗階段' })
  @IsIn(['sdk', 'api', 'unknown'])
  stage: 'sdk' | 'api' | 'unknown';

  @ApiProperty({ description: '錯誤訊息（可能很長，限 2000 字）' })
  @IsString()
  @MaxLength(2000)
  message: string;

  @ApiPropertyOptional({ description: '錯誤碼（如 PlatformException code）' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  code?: string;

  @ApiPropertyOptional({ description: 'HTTP 狀態碼（API 階段才有）' })
  @IsOptional()
  @IsInt()
  httpStatus?: number;

  @ApiPropertyOptional({ enum: ['ios', 'android', 'web'], description: '平台' })
  @IsOptional()
  @IsIn(['ios', 'android', 'web'])
  platform?: 'ios' | 'android' | 'web';

  @ApiPropertyOptional({ description: 'OS 版本' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  osVersion?: string;

  @ApiPropertyOptional({ description: 'App 版本' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  appVersion?: string;

  @ApiPropertyOptional({ description: '裝置型號' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceModel?: string;

  @ApiPropertyOptional({ enum: ['wifi', 'mobile', 'none', 'other'], description: '當下網路類型' })
  @IsOptional()
  @IsIn(['wifi', 'mobile', 'none', 'other'])
  networkType?: 'wifi' | 'mobile' | 'none' | 'other';

  @ApiPropertyOptional({ description: 'Wi-Fi SSID（若可取得）' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  wifiSsid?: string;

  @ApiPropertyOptional({ description: 'iso8601 時間戳（裝置端）' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  occurredAt?: string;
}
