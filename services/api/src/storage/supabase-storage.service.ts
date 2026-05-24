import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class SupabaseStorageService {
  private readonly logger = new Logger(SupabaseStorageService.name);
  private readonly supabaseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly bucket = 'profile-photos';

  constructor(private readonly configService: ConfigService) {
    this.supabaseUrl = this.configService.get<string>('SUPABASE_URL', '');
    this.serviceRoleKey = this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY', '');
  }

  async uploadPhoto(buffer: Buffer, filename: string, mimetype: string): Promise<string | null> {
    if (!this.supabaseUrl || !this.serviceRoleKey) {
      this.logger.warn(
        'Supabase Storage 未設定 (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)，照片上傳跳過',
      );
      return null;
    }

    const path = `remote/${new Date().toISOString().slice(0, 10)}/${filename}`;

    try {
      await axios.post(`${this.supabaseUrl}/storage/v1/object/${this.bucket}/${path}`, buffer, {
        headers: {
          Authorization: `Bearer ${this.serviceRoleKey}`,
          'Content-Type': mimetype,
          'x-upsert': 'true',
        },
        maxContentLength: 10 * 1024 * 1024,
      });

      const publicUrl = `${this.supabaseUrl}/storage/v1/object/public/${this.bucket}/${path}`;
      return publicUrl;
    } catch (error) {
      this.logger.error(`照片上傳至 Supabase Storage 失敗: ${error}`);
      return null;
    }
  }
}
