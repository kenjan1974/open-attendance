import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LineMobileLoginDto {
  @ApiProperty({ description: 'LINE SDK 取得的 access token' })
  @IsString()
  @IsNotEmpty()
  lineAccessToken: string;
}
