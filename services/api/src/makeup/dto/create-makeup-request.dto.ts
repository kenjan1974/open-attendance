import { IsDateString, IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMakeupRequestDto {
  @ApiProperty({ example: '2026-03-17', description: '補卡日期' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: '09:00', description: '補卡時間' })
  @IsString()
  makeupTime: string;

  @ApiProperty({ enum: ['clock_in', 'clock_out'], description: '補卡類型' })
  @IsIn(['clock_in', 'clock_out'])
  type: 'clock_in' | 'clock_out';

  @ApiPropertyOptional({ description: '補卡原因' })
  @IsOptional()
  @IsString()
  reason?: string;
}
