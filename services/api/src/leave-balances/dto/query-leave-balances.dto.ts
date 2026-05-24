import { IsInt, IsOptional, IsUUID, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QueryLeaveBalancesDto {
  @ApiProperty({ description: '年度' })
  @IsInt()
  @Min(2020)
  @Max(2100)
  @Type(() => Number)
  year: number;
  @ApiPropertyOptional() @IsOptional() @IsUUID() employeeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() leaveTypeId?: string;
}
