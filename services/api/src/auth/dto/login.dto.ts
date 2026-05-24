import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'ADMIN001', description: '員工編號' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  empNo: string;

  @ApiProperty({ example: 'Admin@1234', description: '密碼' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}
