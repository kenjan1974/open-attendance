import { IsString, IsOptional, IsNumber, IsUUID, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateCompanySettingsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() companyName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(-90) @Max(90) lat?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(-180) @Max(180) lng?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(10) @Max(5000) geoFenceRadius?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() wifiSsid?: string;
  @ApiPropertyOptional({
    description: '允許辦公室打卡的固定 IP 清單，每行或逗號分隔，支援 IPv4 CIDR',
  })
  @IsOptional()
  @IsString()
  clockIpAllowlist?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lineChannelId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lineChannelSecret?: string;
  @ApiPropertyOptional({ description: '人事部門 ID (UUID)' })
  @IsOptional()
  @IsUUID()
  hrDepartmentId?: string;
}
