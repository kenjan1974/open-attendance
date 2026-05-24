import { IsBoolean, IsDateString, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAnnouncementDto {
  @ApiProperty({ description: '公告標題' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title: string;

  @ApiProperty({ description: '公告內容' })
  @IsString()
  @MinLength(2)
  content: string;

  @ApiPropertyOptional({ description: '分類，例如 general / policy / event' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;

  @ApiPropertyOptional({ description: '是否發布' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @ApiPropertyOptional({ description: '發布時間，未填且 isPublished=true 時使用目前時間' })
  @IsOptional()
  @IsDateString()
  publishedAt?: string;

  @ApiPropertyOptional({ description: '到期時間' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
