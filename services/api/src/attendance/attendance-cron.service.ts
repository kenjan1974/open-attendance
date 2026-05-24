import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, Not } from 'typeorm';
import { isClockExempt } from './anomaly-detection.service';
import { AttendanceSettlementService } from './attendance-settlement.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CronLockService } from '../common/services/cron-lock.service';
import { Employee } from '../employees/entities/employee.entity';
import { Attendance } from './entities/attendance.entity';
import { ATTENDANCE_STATUS } from './attendance.constants';

@Injectable()
export class AttendanceCronService {
  private readonly logger = new Logger(AttendanceCronService.name);

  constructor(
    private readonly settlementService: AttendanceSettlementService,
    private readonly notificationsService: NotificationsService,
    private readonly cronLock: CronLockService,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
  ) {}

  /**
   * 每天 23:30 執行：處理當天未打下班卡的記錄，並通知受影響員工
   */
  @Cron('30 23 * * *', { timeZone: 'Asia/Taipei' })
  async handleEndOfDay(): Promise<void> {
    await this.cronLock.withLock('end-of-day', 30, async () => {
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      this.logger.log(`開始每日結算：${dateStr}`);

      try {
        const result = await this.settlementService.processEndOfDay(dateStr);
        this.logger.log(`每日結算完成：處理 ${result.processed} 筆`);

        if (result.processed > 0) {
          const affected = await this.attendanceRepo.find({
            where: { date: dateStr, status: ATTENDANCE_STATUS.MISSING_CLOCK_OUT },
            select: ['employeeId'],
          });
          const ids = [...new Set(affected.map((r) => r.employeeId))];
          if (ids.length > 0) {
            await this.notificationsService.sendReminderToMany(ids, {
              type: 'anomaly_alert',
              detail: '系統偵測您今日未打下班卡，出勤紀錄已標記為異常，請至 App 確認或申請補卡。',
            });
            this.logger.log(`缺卡異常通知已發送：${ids.length} 人`);
          }
        }
      } catch (error) {
        this.logger.error(`每日結算失敗：${error}`);
      }
    });
  }

  /**
   * 每天 08:30 執行：提醒尚未打上班卡的員工
   */
  @Cron('30 8 * * 1-5', { timeZone: 'Asia/Taipei' })
  async handleClockInReminder(): Promise<void> {
    await this.cronLock.withLock('clock-in-reminder', 10, async () => {
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      this.logger.log(`上班打卡提醒：${dateStr}`);

      try {
        const activeEmployees = await this.employeeRepo.find({
          where: { status: 'active' },
          select: ['id', 'role', 'noClockRequired'],
        });

        const todayRecords = await this.attendanceRepo.find({
          where: { date: dateStr, clockIn: Not(IsNull()) },
          select: ['employeeId'],
        });

        const clockedInIds = new Set(todayRecords.map((r) => r.employeeId));
        const notClockedIn = activeEmployees
          .filter((e) => !isClockExempt(e.role, e.noClockRequired) && !clockedInIds.has(e.id))
          .map((e) => e.id);

        if (notClockedIn.length > 0) {
          await this.notificationsService.sendReminderToMany(notClockedIn, {
            type: 'clock_in_reminder',
            date: dateStr,
          });
          this.logger.log(`上班提醒已發送：${notClockedIn.length} 人`);
        }
      } catch (error) {
        this.logger.error(`上班打卡提醒失敗：${error}`);
      }
    });
  }

  /**
   * 每天 18:00 執行：提醒尚未打下班卡的員工
   */
  @Cron('0 18 * * 1-5', { timeZone: 'Asia/Taipei' })
  async handleClockOutReminder(): Promise<void> {
    await this.cronLock.withLock('clock-out-reminder', 10, async () => {
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      this.logger.log(`下班打卡提醒：${dateStr}`);

      try {
        const todayRecords = await this.attendanceRepo.find({
          where: { date: dateStr, clockIn: Not(IsNull()), clockOut: IsNull() },
          select: ['employeeId'],
        });

        const notClockedOut = todayRecords.map((r) => r.employeeId);

        if (notClockedOut.length > 0) {
          await this.notificationsService.sendReminderToMany(notClockedOut, {
            type: 'clock_out_reminder',
            date: dateStr,
          });
          this.logger.log(`下班提醒已發送：${notClockedOut.length} 人`);
        }
      } catch (error) {
        this.logger.error(`下班打卡提醒失敗：${error}`);
      }
    });
  }
}
