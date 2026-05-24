import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AppleMobileLoginDto {
  @ApiProperty({ description: 'Sign in with Apple 取得的 identity token（JWT）' })
  @IsString()
  @IsNotEmpty()
  identityToken: string;

  @ApiPropertyOptional({ description: '用戶全名（僅首次授權時 Apple 提供）' })
  @IsString()
  @IsOptional()
  fullName?: string;
}
