import { IsDateString, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LEAVE_UNITS,
  MISCARRIAGE_SUBTYPES,
  type LeaveUnit,
  type MiscarriageSubtype,
} from '../leave-request.types';

export class PreviewLeaveRequestDto {
  @ApiProperty({ description: '假別 ID' })
  @IsUUID()
  leaveTypeId: string;

  @ApiProperty({ example: '2026-05-04', description: '起始日期' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ example: '2026-05-11', description: '結束日期（固定天數假別可省略）' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: '08:30', description: '起始時間（小時假／半天假用）' })
  @IsOptional()
  @IsString()
  startTime?: string;

  @ApiPropertyOptional({ example: '14:00', description: '結束時間（小時假／半天假用）' })
  @IsOptional()
  @IsString()
  endTime?: string;

  @ApiProperty({ enum: LEAVE_UNITS, description: '請假單位' })
  @IsIn(LEAVE_UNITS)
  unit: LeaveUnit;

  @ApiPropertyOptional({
    enum: MISCARRIAGE_SUBTYPES,
    description: '流產假子類型（僅流產假需要）',
  })
  @IsOptional()
  @IsIn(MISCARRIAGE_SUBTYPES)
  miscarriageSubtype?: MiscarriageSubtype;
}
