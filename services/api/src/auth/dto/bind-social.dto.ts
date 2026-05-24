import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BindSocialDto {
  @ApiProperty({ description: '員工編號', example: 'EMP001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  empNo: string;

  @ApiProperty({ description: '系統密碼' })
  @IsString()
  @IsNotEmpty()
  password: string;
}
