import { IsString, IsNotEmpty, IsIn, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDeviceDto {
  @ApiProperty({ description: 'FCM device token' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  deviceToken: string;

  @ApiProperty({ description: '裝置平台', enum: ['ios', 'android'] })
  @IsString()
  @IsIn(['ios', 'android'])
  platform: 'ios' | 'android';

  @ApiPropertyOptional({ description: '裝置名稱', example: 'iPhone 15 Pro' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  deviceName?: string;
}
