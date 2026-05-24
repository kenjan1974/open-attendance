import { IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class InitializeLeaveBalancesDto {
  @ApiProperty({ description: '年度' })
  @IsInt()
  @Min(2020)
  @Max(2100)
  @Type(() => Number)
  year: number;
}
