import { IsOptional, IsString, IsUUID, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryEmployeesDto {
  @ApiPropertyOptional({ default: 1, description: '頁碼' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, description: '每頁筆數（最多 100）' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number = 20;

  @ApiPropertyOptional({ description: '搜尋（姓名 或 員工編號）' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: '部門 ID (UUID)' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ enum: ['active', 'inactive'], description: '狀態' })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;

  @ApiPropertyOptional({
    enum: [1, 2, 3, 4, 99],
    description: '角色：1=管理員, 2=一般員工/組長, 3=人事, 4=會計, 99=老闆',
  })
  @IsOptional()
  @IsIn([1, 2, 3, 4, 99])
  @Type(() => Number)
  role?: number;
}
