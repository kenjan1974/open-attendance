import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ApproveDto {
  @ApiPropertyOptional({ description: '簽核備註' })
  @IsOptional()
  @IsString()
  note?: string;
}
