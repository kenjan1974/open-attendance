import { BadRequestException } from '@nestjs/common';
import { SupabaseStorageService } from '../storage/supabase-storage.service';
import { LeaveUploadController } from './leave-upload.controller';

describe('LeaveUploadController.uploadAttachment', () => {
  const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

  it('使用 magic bytes 決定 MIME type，並改用 UUID 檔名', async () => {
    const storageService = {
      uploadPhoto: jest.fn().mockResolvedValue('https://storage.example/attachment.jpg'),
    };
    const controller = new LeaveUploadController(
      storageService as unknown as SupabaseStorageService,
    );

    const result = await controller.uploadAttachment({
      buffer: jpegBuffer,
      mimetype: 'image/jpeg',
      originalname: 'diagnosis.png',
    } as Express.Multer.File);

    expect(result).toEqual({ url: 'https://storage.example/attachment.jpg' });
    expect(storageService.uploadPhoto).toHaveBeenCalledWith(
      jpegBuffer,
      expect.stringMatching(/^leave-[0-9a-f-]{36}\.jpg$/),
      'image/jpeg',
    );
    expect(storageService.uploadPhoto.mock.calls[0][1]).not.toContain('diagnosis');
  });

  it('拒絕內容不符合圖片格式的附件', async () => {
    const controller = new LeaveUploadController({
      uploadPhoto: jest.fn(),
    } as unknown as SupabaseStorageService);

    await expect(
      controller.uploadAttachment({
        buffer: Buffer.from('not an image'),
        mimetype: 'image/jpeg',
        originalname: 'fake.jpg',
      } as Express.Multer.File),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
