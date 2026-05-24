import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GoogleMobileLoginDto {
  @ApiProperty({ description: 'Google Sign-In SDK 取得的 ID Token' })
  @IsString()
  @IsNotEmpty()
  idToken: string;
}
