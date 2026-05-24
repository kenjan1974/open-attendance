import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class DailyOverviewQueryDto {
  @ApiPropertyOptional({ description: '查詢日期（YYYY-MM-DD），預設今日', example: '2026-03-21' })
  @IsOptional()
  @IsDateString()
  date?: string;
}

export class MonthlyReportQueryDto {
  @ApiProperty({ description: '年份', example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  @Max(2099)
  year: number;

  @ApiProperty({ description: '月份（1-12）', example: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @ApiPropertyOptional({ description: '部門 ID 篩選' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;
}

export class PayrollQueryDto {
  @ApiProperty({ description: '年份', example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  @Max(2099)
  year: number;

  @ApiProperty({ description: '月份（1-12）', example: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;
}

export class AnnualStatsQueryDto {
  @ApiProperty({ description: '年份', example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  @Max(2099)
  year: number;
}

export class CustomRangeQueryDto {
  @ApiProperty({ description: '起始日期（YYYY-MM-DD）', example: '2026-01-01' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ description: '結束日期（YYYY-MM-DD）', example: '2026-03-31' })
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional({ description: '部門 ID 篩選' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;
}
