import { BadRequestException } from '@nestjs/common';

export interface VerifiedImageFile {
  extension: 'jpg' | 'png' | 'webp';
  mimetype: 'image/jpeg' | 'image/png' | 'image/webp';
}

export function verifyImageFile(buffer: Buffer): VerifiedImageFile {
  if (isJpeg(buffer)) return { extension: 'jpg', mimetype: 'image/jpeg' };
  if (isPng(buffer)) return { extension: 'png', mimetype: 'image/png' };
  if (isWebp(buffer)) return { extension: 'webp', mimetype: 'image/webp' };

  throw new BadRequestException('檔案內容不符合 JPEG / PNG / WebP 格式');
}

function isJpeg(buffer: Buffer): boolean {
  return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function isPng(buffer: Buffer): boolean {
  return (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  );
}

function isWebp(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}
