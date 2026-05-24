import { IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class GenerateAnnualLeaveDto {
  @ApiProperty({
    description: '要預先生成特休的目標年度（通常為下一年）',
    example: 2027,
    minimum: 2024,
    maximum: 2100,
  })
  @IsInt()
  @Min(2024)
  @Max(2100)
  @Type(() => Number)
  year: number;
}
