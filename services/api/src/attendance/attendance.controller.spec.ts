import { BadRequestException } from '@nestjs/common';
import { Employee } from '../employees/entities/employee.entity';
import { AttendanceController } from './attendance.controller';
import { AttendanceClockService } from './attendance-clock.service';
import { AttendanceQueryService } from './attendance-query.service';
import { SupabaseStorageService } from '../storage/supabase-storage.service';

describe('AttendanceController.uploadPhoto', () => {
  const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  it('使用 magic bytes 決定 MIME type，並改用 UUID 檔名', async () => {
    const storageService = {
      uploadPhoto: jest.fn().mockResolvedValue('https://storage.example/photo.png'),
    };
    const controller = new AttendanceController(
      {} as AttendanceClockService,
      {} as AttendanceQueryService,
      storageService as unknown as SupabaseStorageService,
    );

    const result = await controller.uploadPhoto(
      { id: 'employee-001' } as Employee,
      {
        buffer: pngBuffer,
        mimetype: 'application/octet-stream',
        originalname: 'unsafe-name.jpg',
      } as Express.Multer.File,
    );

    expect(result).toEqual({ url: 'https://storage.example/photo.png' });
    expect(storageService.uploadPhoto).toHaveBeenCalledWith(
      pngBuffer,
      expect.stringMatching(/^employee-001_[0-9a-f-]{36}\.png$/),
      'image/png',
    );
    expect(storageService.uploadPhoto.mock.calls[0][1]).not.toContain('unsafe-name');
  });

  it('拒絕內容不符合圖片格式的檔案', async () => {
    const controller = new AttendanceController(
      {} as AttendanceClockService,
      {} as AttendanceQueryService,
      {
        uploadPhoto: jest.fn(),
      } as unknown as SupabaseStorageService,
    );

    await expect(
      controller.uploadPhoto(
        { id: 'employee-001' } as Employee,
        {
          buffer: Buffer.from('not an image'),
          mimetype: 'image/png',
          originalname: 'fake.png',
        } as Express.Multer.File,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
