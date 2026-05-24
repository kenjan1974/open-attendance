import {
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ClockInDto {
  @ApiProperty({ description: '打卡方式', enum: ['gps', 'wifi', 'remote'] })
  @IsIn(['gps', 'wifi', 'remote'])
  method: 'gps' | 'wifi' | 'remote';

  @ApiPropertyOptional({ description: '緯度（GPS 打卡必填）' })
  @IsNumber()
  @IsOptional()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({ description: '經度（GPS 打卡必填）' })
  @IsNumber()
  @IsOptional()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({ description: 'Wi-Fi SSID' })
  @IsString()
  @IsOptional()
  wifiSsid?: string;

  @ApiPropertyOptional({ description: 'GPS 精準度（公尺），室內可能較大' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  accuracy?: number;

  @ApiPropertyOptional({ description: '是否外勤打卡' })
  @IsBoolean()
  @IsOptional()
  isRemote?: boolean;

  @ApiPropertyOptional({ description: '外勤照片 URL（Supabase Storage）' })
  @IsString()
  @IsOptional()
  photoUrl?: string;

  @ApiProperty({ description: 'App 取得的裝置識別碼' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  deviceId: string;

  @ApiPropertyOptional({ description: '裝置平台', enum: ['ios', 'android'] })
  @IsIn(['ios', 'android'])
  @IsOptional()
  devicePlatform?: 'ios' | 'android';

  @ApiPropertyOptional({ description: '裝置型號' })
  @IsString()
  @IsOptional()
  @MaxLength(120)
  deviceModel?: string;
}
