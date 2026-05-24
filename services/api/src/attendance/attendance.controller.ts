import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  InternalServerErrorException,
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { verifyImageFile } from '../common/files/image-file.util';
import { Employee } from '../employees/entities/employee.entity';
import { AttendanceClockService } from './attendance-clock.service';
import { AttendanceQueryService } from './attendance-query.service';
import { SupabaseStorageService } from '../storage/supabase-storage.service';
import { ClockInDto } from './dto/clock-in.dto';
import { ClockOutDto } from './dto/clock-out.dto';
import { MonthlyQueryDto } from './dto/attendance-query.dto';

@ApiTags('attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly clockService: AttendanceClockService,
    private readonly queryService: AttendanceQueryService,
    private readonly storageService: SupabaseStorageService,
  ) {}

  @Post('clock-in')
  @ApiOperation({ summary: '上班打卡' })
  @ApiResponse({ status: 200, description: '打卡成功' })
  @ApiResponse({ status: 400, description: '不在公司範圍 / Wi-Fi 不符' })
  @ApiResponse({ status: 409, description: '今日已打上班卡' })
  clockIn(@CurrentUser() user: Employee, @Body() dto: ClockInDto, @Req() req: Request) {
    return this.clockService.clockIn(user.id, dto, this.resolveClientIp(req));
  }

  @Post('clock-out')
  @ApiOperation({ summary: '下班打卡' })
  @ApiResponse({ status: 200, description: '打卡成功' })
  @ApiResponse({ status: 400, description: '尚未打上班卡' })
  @ApiResponse({ status: 409, description: '今日已打下班卡' })
  clockOut(@CurrentUser() user: Employee, @Body() dto: ClockOutDto, @Req() req: Request) {
    return this.clockService.clockOut(user.id, dto, this.resolveClientIp(req));
  }

  @Get('today')
  @ApiOperation({ summary: '查詢當日打卡狀態' })
  getToday(@CurrentUser() user: Employee) {
    return this.queryService.getToday(user.id);
  }

  @Get('monthly')
  @ApiOperation({ summary: '查詢當月打卡列表' })
  getMonthly(@CurrentUser() user: Employee, @Query() query: MonthlyQueryDto) {
    return this.queryService.getMonthly(user.id, query.year, query.month);
  }

  @Post('upload-photo')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: '上傳外勤打卡照片' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({ status: 200, description: '上傳成功，回傳照片 URL' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        // 接受 image/* 及 octet-stream（部分 Dart/Flutter 版本不帶 MIME type）
        if (
          !file.mimetype.match(/^image\/(jpeg|jpg|png|webp)$/) &&
          file.mimetype !== 'application/octet-stream'
        ) {
          cb(new BadRequestException('僅支援 JPEG / PNG / WebP 格式'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async uploadPhoto(@CurrentUser() user: Employee, @UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('請上傳照片檔案');
    }

    const verified = verifyImageFile(file.buffer);
    const filename = `${user.id}_${randomUUID()}.${verified.extension}`;
    const url = await this.storageService.uploadPhoto(file.buffer, filename, verified.mimetype);

    if (!url) {
      throw new InternalServerErrorException(
        '照片上傳至雲端儲存空間失敗，請確認伺服器 Supabase 設定',
      );
    }

    return { url };
  }

  private resolveClientIp(req: Request): string | undefined {
    const forwardedFor = req.headers['x-forwarded-for'];
    if (Array.isArray(forwardedFor)) return forwardedFor[0];
    return forwardedFor ?? req.ip ?? req.socket.remoteAddress;
  }
}
