import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RejectDto {
  @ApiPropertyOptional({ description: '駁回原因' })
  @IsOptional()
  @IsString()
  note?: string;
}
