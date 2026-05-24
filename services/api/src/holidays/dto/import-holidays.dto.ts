import { IsInt, IsArray, ValidateNested, Min, Max, IsBoolean, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateHolidayDto } from './create-holiday.dto';

export class ImportHolidaysDto {
  @ApiProperty() @IsInt() @Min(2020) @Max(2100) year: number;
  @ApiProperty({ type: [CreateHolidayDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateHolidayDto)
  holidays: CreateHolidayDto[];
  /** true 時先刪除該年所有 national_holiday 再新增 */
  @ApiPropertyOptional() @IsOptional() @IsBoolean() replace?: boolean;
}
