import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BindingCodeDto {
  @ApiProperty({ description: '員工 UUID', example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  employeeId: string;
}
