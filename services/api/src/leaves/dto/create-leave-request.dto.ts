import { IsUUID, IsDateString, IsNumber, IsOptional, IsString, IsIn, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LEAVE_UNITS,
  MISCARRIAGE_SUBTYPES,
  type LeaveUnit,
  type MiscarriageSubtype,
} from '../leave-request.types';

export class CreateLeaveRequestDto {
  @ApiProperty({ description: '假別 ID' })
  @IsUUID()
  leaveTypeId: string;

  @ApiProperty({ example: '2026-03-20', description: '起始日期' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2026-03-21', description: '結束日期' })
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional({ example: '09:00', description: '起始時間（時數制請假）' })
  @IsOptional()
  @IsString()
  startTime?: string;

  @ApiPropertyOptional({ example: '12:00', description: '結束時間（時數制請假）' })
  @IsOptional()
  @IsString()
  endTime?: string;

  @ApiProperty({ enum: LEAVE_UNITS, description: '請假單位' })
  @IsIn(LEAVE_UNITS)
  unit: LeaveUnit;

  @ApiPropertyOptional({ description: '請假時數（由 API 重算，前端可不傳）' })
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  hours?: number;

  @ApiPropertyOptional({
    enum: MISCARRIAGE_SUBTYPES,
    description: '流產假子類型（僅流產假需要）',
  })
  @IsOptional()
  @IsIn(MISCARRIAGE_SUBTYPES)
  miscarriageSubtype?: MiscarriageSubtype;

  @ApiPropertyOptional({ description: '請假原因' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: '附件 URL' })
  @IsOptional()
  @IsString()
  attachmentUrl?: string;
}
