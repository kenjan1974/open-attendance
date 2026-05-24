import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsUUID,
  IsIn,
  IsDateString,
  IsBoolean,
  IsNumber,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEmployeeDto {
  @ApiProperty({ example: 'EMP001', description: '員工編號' })
  @IsString()
  @IsNotEmpty()
  empNo: string;

  @ApiProperty({ example: '王小明', description: '姓名' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'wang@example.com', description: '電子郵件' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '0912345678', description: '電話' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: '部門 ID (UUID)' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ example: '工程師', description: '職稱' })
  @IsOptional()
  @IsString()
  position?: string;

  @ApiProperty({ example: '2024-01-01', description: '到職日 (YYYY-MM-DD)' })
  @IsDateString()
  hireDate: string;

  @ApiPropertyOptional({ description: '班別 ID (UUID)' })
  @IsOptional()
  @IsUUID()
  shiftId?: string;

  @ApiPropertyOptional({
    enum: [1, 2, 3, 4, 99],
    description: '角色：1=管理員, 2=一般員工/組長, 3=人事, 4=會計, 99=老闆',
  })
  @IsOptional()
  @IsIn([1, 2, 3, 4, 99])
  role?: number;

  @ApiPropertyOptional({ description: '初始密碼（最少 6 字元）' })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({ description: '是否為最高主管（全公司僅一人）' })
  @IsOptional()
  @IsBoolean()
  isTopManager?: boolean;

  @ApiPropertyOptional({ description: '免打卡員工（不跑差勤異常偵測，仍可申請假單）' })
  @IsOptional()
  @IsBoolean()
  noClockRequired?: boolean;

  @ApiPropertyOptional({ description: '代理人 ID (UUID)' })
  @IsOptional()
  @IsUUID()
  deputyId?: string;

  @ApiPropertyOptional({ example: 36000, description: '月薪（用於薪資輔助報表試算）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthlySalary?: number;
}
