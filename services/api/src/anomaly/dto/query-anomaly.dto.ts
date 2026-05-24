import { IsOptional, IsString, IsDateString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ANOMALY_STATUS_VALUES, ANOMALY_TYPE_VALUES } from '../anomaly.constants';
import type { AnomalySeverity, AnomalyStatus, AnomalyType } from '../anomaly.constants';

export class QueryAnomalyDto {
  @ApiPropertyOptional({ description: '員工 ID' })
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiPropertyOptional({ description: '起始日期 (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: '結束日期 (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: '異常類型',
    enum: ANOMALY_TYPE_VALUES,
  })
  @IsOptional()
  @IsString()
  anomalyType?: AnomalyType;

  @ApiPropertyOptional({
    description: '狀態',
    enum: ANOMALY_STATUS_VALUES,
  })
  @IsOptional()
  @IsString()
  status?: AnomalyStatus;

  @ApiPropertyOptional({ description: '嚴重程度', enum: ['warning', 'critical'] })
  @IsOptional()
  @IsString()
  severity?: AnomalySeverity;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}
