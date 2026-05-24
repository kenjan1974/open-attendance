import { IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertScheduleDto {
  @ApiProperty({ description: '員工 ID' })
  @IsUUID()
  employeeId: string;

  @ApiProperty({ description: '排班日期 YYYY-MM-DD' })
  @IsDateString()
  date: string;

  @ApiProperty({ description: '班別 ID' })
  @IsUUID()
  shiftId: string;

  @ApiPropertyOptional({ description: '備註' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
