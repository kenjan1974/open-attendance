import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class CronLockService {
  private readonly logger = new Logger(CronLockService.name);

  constructor(private readonly dataSource: DataSource) {}

  /**
   * 以 DB 行級鎖確保同一 job 在多實例中只執行一次。
   * 若鎖已被持有，跳過本次執行並回傳 null。
   */
  async withLock<T>(jobName: string, ttlMinutes: number, fn: () => Promise<T>): Promise<T | null> {
    const acquired = await this.tryAcquire(jobName, ttlMinutes);
    if (!acquired) {
      this.logger.warn(`排程 [${jobName}] 已由另一實例執行，本次跳過`);
      return null;
    }
    try {
      return await fn();
    } finally {
      await this.release(jobName);
    }
  }

  private async tryAcquire(jobName: string, ttlMinutes: number): Promise<boolean> {
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    // 先清除已過期的鎖，避免 crash 後鎖永遠殘留
    await this.dataSource.query(
      `DELETE FROM cron_locks WHERE job_name = $1 AND expires_at < NOW()`,
      [jobName],
    );

    try {
      await this.dataSource.query(`INSERT INTO cron_locks (job_name, expires_at) VALUES ($1, $2)`, [
        jobName,
        expiresAt,
      ]);
      return true;
    } catch {
      // 唯一鍵衝突 → 另一實例已持有鎖
      return false;
    }
  }

  private async release(jobName: string): Promise<void> {
    await this.dataSource.query(`DELETE FROM cron_locks WHERE job_name = $1`, [jobName]);
  }
}
