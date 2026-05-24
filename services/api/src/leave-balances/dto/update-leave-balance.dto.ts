import { IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateLeaveBalanceDto {
  @ApiProperty({ description: '核給天數（不可為負數）' }) @IsNumber() @Min(0) totalDays: number;
}
