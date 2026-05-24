import { IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class MonthlyQueryDto {
  @ApiProperty({ description: '年份', example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2024)
  @Max(2100)
  year: number;

  @ApiProperty({ description: '月份（1-12）', example: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;
}
