import { IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ResolveAnomalyDto {
  @ApiProperty({ description: '處理方式', enum: ['approve', 'dismiss', 'waive'] })
  @IsString()
  @IsIn(['approve', 'dismiss', 'waive'])
  resolutionType: string;

  @ApiPropertyOptional({ description: '備註' })
  @IsOptional()
  @IsString()
  note?: string;
}
