import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BindLineDto {
  @ApiProperty({ description: '員工編號', example: 'EMP001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  empNo: string;

  @ApiProperty({ description: '6 位數綁定碼', example: '123456' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  bindingCode: string;
}
