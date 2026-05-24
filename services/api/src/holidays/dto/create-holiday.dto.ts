import { IsString, IsNotEmpty, IsIn, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateHolidayDto {
  @ApiProperty({ example: '2026-01-01' }) @IsDateString() date: string;
  @ApiProperty({ example: '元旦' }) @IsString() @IsNotEmpty() name: string;
  @ApiProperty({ enum: ['national_holiday', 'company_holiday', 'makeup_workday'] })
  @IsIn(['national_holiday', 'company_holiday', 'makeup_workday'])
  type: 'national_holiday' | 'company_holiday' | 'makeup_workday';
}
