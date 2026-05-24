import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'crypto';
import { verifyImageFile } from '../common/files/image-file.util';
import { SupabaseStorageService } from '../storage/supabase-storage.service';

@ApiTags('leave-requests')
@ApiBearerAuth()
@Controller('leave-requests')
export class LeaveUploadController {
  constructor(private readonly storageService: SupabaseStorageService) {}

  @Post('upload-attachment')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: '上傳請假附件' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({ status: 200, description: '上傳成功，回傳附件 URL' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype.match(/^image\/(jpeg|png|webp)$/)) {
          cb(new BadRequestException('僅支援 JPEG / PNG / WebP 格式'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async uploadAttachment(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('請提供檔案');

    const verified = verifyImageFile(file.buffer);
    const filename = `leave-${randomUUID()}.${verified.extension}`;
    const url = await this.storageService.uploadPhoto(file.buffer, filename, verified.mimetype);

    if (!url) throw new BadRequestException('檔案上傳失敗，請稍後再試');

    return { url };
  }
}
