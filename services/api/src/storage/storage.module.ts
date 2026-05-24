import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupabaseStorageService } from './supabase-storage.service';

/**
 * 統一的 Storage 模組
 * 目前僅支援 Supabase Storage；未來可在此加入其他 provider（local / S3 等）。
 */
@Module({
  imports: [ConfigModule],
  providers: [SupabaseStorageService],
  exports: [SupabaseStorageService],
})
export class StorageModule {}
