import { IsDateString, IsString, IsNumber, IsOptional, IsIn, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOvertimeRequestDto {
  @ApiProperty({ example: '2026-03-22', description: '加班日期' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: '09:00', description: '開始時間' })
  @IsString()
  startTime: string;

  @ApiProperty({ example: '17:00', description: '結束時間' })
  @IsString()
  endTime: string;

  @ApiProperty({ description: '加班時數' })
  @IsNumber()
  @Min(1)
  hours: number;

  @ApiProperty({ enum: ['weekend', 'holiday', 'typhoon'], description: '加班類型' })
  @IsIn(['weekend', 'holiday', 'typhoon'])
  overtimeType: 'weekend' | 'holiday' | 'typhoon';

  @ApiPropertyOptional({ description: '加班原因' })
  @IsOptional()
  @IsString()
  reason?: string;
}
