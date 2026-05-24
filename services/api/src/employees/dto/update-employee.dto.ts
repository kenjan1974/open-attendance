import { PartialType, OmitType } from '@nestjs/swagger';
import { IsOptional, Allow } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CreateEmployeeDto } from './create-employee.dto';

export class UpdateEmployeeDto extends PartialType(
  OmitType(CreateEmployeeDto, ['password'] as const),
) {
  @ApiPropertyOptional({ description: 'LINE User ID（設為 null 可解除綁定）', nullable: true })
  @IsOptional()
  @Allow()
  lineUserId?: string | null;

  @ApiPropertyOptional({ description: 'LINE 顯示名稱', nullable: true })
  @IsOptional()
  @Allow()
  lineDisplayName?: string | null;

  @ApiPropertyOptional({ description: 'LINE 綁定時間', nullable: true })
  @IsOptional()
  @Allow()
  lineBindingAt?: Date | null;

  @ApiPropertyOptional({ description: 'Google ID（設為 null 可解除綁定）', nullable: true })
  @IsOptional()
  @Allow()
  googleId?: string | null;

  @ApiPropertyOptional({ description: 'Google 電子郵件', nullable: true })
  @IsOptional()
  @Allow()
  googleEmail?: string | null;

  @ApiPropertyOptional({ description: 'Google 綁定時間', nullable: true })
  @IsOptional()
  @Allow()
  googleBindingAt?: Date | null;

  @ApiPropertyOptional({ description: 'Apple ID（設為 null 可解除綁定）', nullable: true })
  @IsOptional()
  @Allow()
  appleId?: string | null;

  @ApiPropertyOptional({ description: 'Apple 電子郵件', nullable: true })
  @IsOptional()
  @Allow()
  appleEmail?: string | null;

  @ApiPropertyOptional({ description: 'Apple 綁定時間', nullable: true })
  @IsOptional()
  @Allow()
  appleBindingAt?: Date | null;
}
