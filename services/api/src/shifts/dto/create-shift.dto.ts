import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIn,
  IsInt,
  IsNumber,
  Min,
  ValidateIf,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateShiftDto {
  @ApiProperty() @IsString() @IsNotEmpty() name: string;

  @ApiProperty({ enum: ['fixed', 'flexible'] })
  @IsIn(['fixed', 'flexible'])
  shiftType: 'fixed' | 'flexible';

  @ApiPropertyOptional({ description: '上班時間 HH:MM（固定班必填）' })
  @ValidateIf((o: CreateShiftDto) => o.shiftType === 'fixed')
  @IsString()
  @IsNotEmpty()
  startTime?: string;

  @ApiPropertyOptional({ description: '下班時間 HH:MM（固定班必填）' })
  @ValidateIf((o: CreateShiftDto) => o.shiftType === 'fixed')
  @IsString()
  @IsNotEmpty()
  endTime?: string;

  @ApiPropertyOptional({ description: '彈性分鐘（固定班用）' })
  @IsOptional()
  @IsInt()
  @Min(0)
  flexMinutes?: number;

  @ApiPropertyOptional({ description: '最低工時小時數（彈性班必填）' })
  @ValidateIf((o: CreateShiftDto) => o.shiftType === 'flexible')
  @IsNumber()
  @Min(1)
  minHours?: number;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
}
