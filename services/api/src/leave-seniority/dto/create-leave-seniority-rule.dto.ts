import { IsInt, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLeaveSeniorityRuleDto {
  @ApiProperty({ description: '年資起（月數）' }) @IsInt() @Min(0) seniorityMonthsFrom: number;
  @ApiPropertyOptional({ description: '年資止（月數，null=無上限）' })
  @IsOptional()
  @IsInt()
  @Min(1)
  seniorityMonthsTo?: number;
  @ApiProperty({ description: '可享天數' }) @IsNumber() @Min(0) daysEntitled: number;
}
