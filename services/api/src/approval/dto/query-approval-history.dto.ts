import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import type { RequestType } from '../interfaces/approval-flow.interface';

export class QueryApprovalHistoryDto {
  @ApiPropertyOptional({ description: '簽核年度，預設為台北時區目前年度' })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  @Type(() => Number)
  year?: number;

  @ApiPropertyOptional({ enum: ['leave', 'overtime', 'makeup'], description: '表單種類' })
  @IsOptional()
  @IsIn(['leave', 'overtime', 'makeup'])
  requestType?: RequestType;

  @ApiPropertyOptional({ description: '申請人 ID，僅限目前使用者曾簽核過的人員' })
  @IsOptional()
  @IsUUID()
  applicantId?: string;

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
}

export class QueryApprovalHistoryApplicantsDto {
  @ApiPropertyOptional({ description: '簽核年度，預設為台北時區目前年度' })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  @Type(() => Number)
  year?: number;

  @ApiPropertyOptional({ enum: ['leave', 'overtime', 'makeup'], description: '表單種類' })
  @IsOptional()
  @IsIn(['leave', 'overtime', 'makeup'])
  requestType?: RequestType;
}
