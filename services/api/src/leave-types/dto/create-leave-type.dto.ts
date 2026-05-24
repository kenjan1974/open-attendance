import { IsString, IsNotEmpty, IsOptional, IsNumber, IsBoolean, IsIn, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLeaveTypeDto {
  @ApiPropertyOptional({ description: '假別代碼（唯一）' }) @IsOptional() @IsString() code?: string;
  @ApiProperty() @IsString() @IsNotEmpty() name: string;
  @ApiPropertyOptional({ description: '最多天數（null=無限制）' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDays?: number;
  @ApiPropertyOptional({ enum: ['hour', 'half_day', 'day'] })
  @IsOptional()
  @IsIn(['hour', 'half_day', 'day'])
  minUnit?: 'hour' | 'half_day' | 'day';
  @ApiPropertyOptional({ description: '最小單位數值' })
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  minUnitValue?: number;
  @ApiPropertyOptional({ enum: ['full', 'half', 'unpaid'] })
  @IsOptional()
  @IsIn(['full', 'half', 'unpaid'])
  payType?: 'full' | 'half' | 'unpaid';
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isBackendGranted?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isContinuous?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() needsApproval?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() requiresAttachment?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPaid?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
  @ApiPropertyOptional({ enum: [1, 2, 3] }) @IsOptional() @IsIn([1, 2, 3]) approvalLevel?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() sortOrder?: number;
}
