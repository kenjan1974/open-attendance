import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CronLockService } from './services/cron-lock.service';

/**
 * 全域共用模組
 * - 透過 APP_GUARD 將限流、JwtAuthGuard、RolesGuard 註冊為全域守衛
 * - 使用 @Public() 可跳過認證
 * - 使用 @Roles() 可控制角色存取
 */
@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    CronLockService,
  ],
  exports: [CronLockService],
})
export class CommonModule {}
