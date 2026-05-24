import { IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PreviewSeniorityDto {
  @ApiProperty({ description: '年資月數' }) @IsInt() @Min(0) months: number;
}
