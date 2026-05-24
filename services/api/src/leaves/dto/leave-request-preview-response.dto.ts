import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LEAVE_UNITS,
  MISCARRIAGE_SUBTYPES,
  type LeaveUnit,
  type MiscarriageSubtype,
} from '../leave-request.types';

export class LeaveRequestPreviewResponseDto {
  @ApiProperty({ description: '假別 ID' })
  leaveTypeId: string;

  @ApiProperty({ description: '假別名稱' })
  leaveTypeName: string;

  @ApiProperty({ description: '起始日期' })
  startDate: string;

  @ApiProperty({ description: '結束日期' })
  endDate: string;

  @ApiProperty({ enum: LEAVE_UNITS, description: '請假單位' })
  unit: LeaveUnit;

  @ApiProperty({ description: '請假時數' })
  hours: number;

  @ApiProperty({ description: '扣抵天數' })
  chargeDays: number;

  @ApiProperty({ description: '區間內工作日數' })
  workDays: number;

  @ApiProperty({ description: '區間內日曆天數' })
  calendarDays: number;

  @ApiProperty({ description: '是否為固定天數自動帶出的結束日' })
  autoFilledEndDate: boolean;

  @ApiProperty({ description: '是否為連續假別' })
  isContinuous: boolean;

  @ApiProperty({ description: '是否需要簽核' })
  requiresApproval: boolean;

  @ApiPropertyOptional({ enum: MISCARRIAGE_SUBTYPES, description: '流產假子類型' })
  miscarriageSubtype?: MiscarriageSubtype | null;

  @ApiPropertyOptional({ description: '起始時間' })
  startTime?: string | null;

  @ApiPropertyOptional({ description: '結束時間' })
  endTime?: string | null;
}
