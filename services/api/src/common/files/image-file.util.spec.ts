import { BadRequestException } from '@nestjs/common';
import { verifyImageFile } from './image-file.util';

describe('verifyImageFile', () => {
  it('依 magic bytes 辨識 JPEG / PNG / WebP', () => {
    expect(verifyImageFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toEqual({
      extension: 'jpg',
      mimetype: 'image/jpeg',
    });
    expect(verifyImageFile(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toEqual({
      extension: 'png',
      mimetype: 'image/png',
    });
    expect(verifyImageFile(Buffer.from('RIFFxxxxWEBP', 'ascii'))).toEqual({
      extension: 'webp',
      mimetype: 'image/webp',
    });
  });

  it('拒絕副檔名或 MIME type 偽裝但內容不符的檔案', () => {
    expect(() => verifyImageFile(Buffer.from('not an image'))).toThrow(BadRequestException);
  });
});
