import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { NotificationLog } from './entities/notification-log.entity';
import { LineChannel } from './channels/line.channel';
import { FcmChannel } from './channels/fcm.channel';
import { EmailChannel } from './channels/email.channel';
import {
  NotificationPayload,
  buildNotificationMessage,
  ReminderPayload,
  buildReminderMessage,
} from './templates/notification.templates';
import { RequestType } from '../approval/interfaces/approval-flow.interface';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(NotificationLog)
    private readonly notificationLogRepo: Repository<NotificationLog>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    private readonly lineChannel: LineChannel,
    private readonly fcmChannel: FcmChannel,
    private readonly emailChannel: EmailChannel,
  ) {}

  /**
   * 發送通知給多位接收者（每人同時走所有可用管道）
   */
  async sendToMany(
    recipientIds: string[],
    payload: NotificationPayload,
    referenceType: RequestType,
    referenceId: string,
  ): Promise<void> {
    const uniqueIds = [...new Set(recipientIds)];
    const { title, body } = buildNotificationMessage(payload);
    const employees = await this.findRecipients(uniqueIds);
    const fcmResults = await this.fcmChannel.sendBatchWithMeta(
      employees.map((employee) => ({ employeeId: employee.id, empNo: employee.empNo })),
      title,
      body,
      { referenceType, referenceId, messageType: payload.type },
    );

    await this.mapWithConcurrency(employees, 5, async (employee) => {
      try {
        // LINE（override 模式下即使接收者無 lineUserId 也要發送）
        if (employee.lineUserId || this.lineChannel.isOverrideEnabled) {
          const lineResult = await this.lineChannel.sendWithMeta(
            employee.lineUserId ?? '',
            `${title}\n${body}`,
            employee.empNo,
          );
          await this.saveLog(
            employee.id,
            'line',
            payload.type,
            `${title}: ${body}`.slice(0, 500),
            lineResult.success,
            referenceType,
            referenceId,
            lineResult.isOverride,
            lineResult.overrideTarget,
          );
        }

        // FCM（無論成敗都記錄 log，方便除錯）
        const fcmResult = fcmResults.get(employee.id) ?? {
          success: false,
          isOverride: false,
          overrideTarget: null,
        };
        await this.saveLog(
          employee.id,
          'fcm',
          payload.type,
          `${title}: ${body}`.slice(0, 500),
          fcmResult.success,
          referenceType,
          referenceId,
          fcmResult.isOverride,
          fcmResult.overrideTarget,
        );

        // Email
        if (employee.email) {
          const emailSuccess = await this.emailChannel.send(employee.email, title, body);
          await this.saveLog(
            employee.id,
            'email',
            payload.type,
            `${title}: ${body}`.slice(0, 500),
            emailSuccess,
            referenceType,
            referenceId,
            false,
            null,
          );
        }
      } catch (error) {
        this.logger.error(`通知發送失敗 (recipient: ${employee.id})`, error);
      }
    });
  }

  /**
   * 取得個人通知列表（依事件去重，支援按月份篩選）
   */
  async findByEmployee(employeeId: string, limit = 50, offset = 0, year?: number, month?: number) {
    const where: Record<string, unknown> = { employeeId };
    let take: number;
    if (year && month) {
      const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
      const end = new Date(Date.UTC(year, month, 1, 0, 0, 0));
      where.sentAt = Between(start, end);
      take = 500; // 月份視窗：放大 raw 量再去重，避免月初未讀事件被擠掉
    } else {
      take = (limit + offset) * 3;
    }

    const raw = await this.notificationLogRepo.find({
      where,
      order: { sentAt: 'DESC' },
      take,
    });

    const seen = new Set<string>();
    const deduped = raw.filter((log) => {
      const key = this.eventKey(log);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return deduped.slice(offset, offset + limit);
  }

  /**
   * 未讀數量（與 findByEmployee 同一份去重邏輯：取最新一筆 channel 的 isRead）
   */
  async getUnreadCount(employeeId: string): Promise<number> {
    const raw = await this.notificationLogRepo.find({
      where: { employeeId },
      order: { sentAt: 'DESC' },
      take: 300,
      select: ['messageType', 'contentSummary', 'referenceType', 'referenceId', 'isRead'],
    });
    const seen = new Set<string>();
    let unread = 0;
    for (const log of raw) {
      const key = this.eventKey(log);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!log.isRead) unread++;
    }
    return unread;
  }

  /**
   * 標記已讀（同一通知事件的所有管道一起標記）
   */
  async markAsRead(id: string, employeeId: string): Promise<void> {
    const target = await this.notificationLogRepo.findOne({ where: { id, employeeId } });
    if (!target) return;

    if (target.referenceId) {
      await this.notificationLogRepo.update(
        { employeeId, referenceId: target.referenceId, messageType: target.messageType },
        { isRead: true },
      );
    } else {
      await this.notificationLogRepo.update(
        {
          employeeId,
          messageType: target.messageType,
          contentSummary: target.contentSummary ?? undefined,
        },
        { isRead: true },
      );
    }
  }

  /**
   * 全部標記已讀
   */
  async markAllRead(employeeId: string): Promise<void> {
    await this.notificationLogRepo.update({ employeeId, isRead: false }, { isRead: true });
  }

  /**
   * 刪除單則通知（同事件所有管道一起刪除，與 markAsRead 對稱）
   */
  async deleteByEvent(id: string, employeeId: string): Promise<void> {
    const target = await this.notificationLogRepo.findOne({ where: { id, employeeId } });
    if (!target) return;

    if (target.referenceId) {
      await this.notificationLogRepo.delete({
        employeeId,
        referenceId: target.referenceId,
        messageType: target.messageType,
      });
    } else {
      await this.notificationLogRepo.delete({
        employeeId,
        messageType: target.messageType,
        contentSummary: target.contentSummary ?? undefined,
      });
    }
  }

  /**
   * 通知事件 key（同事件不同 channel 應對應同一個 key）
   */
  private eventKey(
    log: Pick<NotificationLog, 'messageType' | 'contentSummary' | 'referenceType' | 'referenceId'>,
  ): string {
    return log.referenceId
      ? `${log.referenceType}|${log.referenceId}|${log.messageType}`
      : `${log.messageType}|${log.contentSummary ?? ''}`;
  }

  /**
   * 外勤打卡通知（單一接收者）
   */
  async sendRemoteClockInNotification(
    recipientId: string,
    title: string,
    body: string,
    attendanceId: string,
  ): Promise<void> {
    try {
      const employee = await this.employeeRepo.findOne({ where: { id: recipientId } });
      if (!employee) return;

      if (employee.lineUserId || this.lineChannel.isOverrideEnabled) {
        const lineResult = await this.lineChannel.sendWithMeta(
          employee.lineUserId ?? '',
          `${title}\n${body}`,
          employee.empNo,
        );
        await this.saveLog(
          recipientId,
          'line',
          'remote_clock_in',
          `${title}: ${body}`.slice(0, 500),
          lineResult.success,
          'attendance',
          attendanceId,
          lineResult.isOverride,
          lineResult.overrideTarget,
        );
      }

      const fcmResult = await this.fcmChannel.sendWithMeta(
        recipientId,
        title,
        body,
        employee.empNo,
      );
      await this.saveLog(
        recipientId,
        'fcm',
        'remote_clock_in',
        `${title}: ${body}`.slice(0, 500),
        fcmResult.success,
        'attendance',
        attendanceId,
        fcmResult.isOverride,
        fcmResult.overrideTarget,
      );

      if (employee.email) {
        const emailSuccess = await this.emailChannel.send(employee.email, title, body);
        await this.saveLog(
          recipientId,
          'email',
          'remote_clock_in',
          `${title}: ${body}`.slice(0, 500),
          emailSuccess,
          'attendance',
          attendanceId,
          false,
          null,
        );
      }
    } catch (error) {
      this.logger.error(`外勤打卡通知發送失敗 (recipient: ${recipientId})`, error);
    }
  }

  /**
   * 發送提醒通知給多位接收者
   */
  async sendReminderToMany(recipientIds: string[], payload: ReminderPayload): Promise<void> {
    const uniqueIds = [...new Set(recipientIds)];
    const { title, body } = buildReminderMessage(payload);
    const employees = await this.findRecipients(uniqueIds);
    const fcmResults = await this.fcmChannel.sendBatchWithMeta(
      employees.map((employee) => ({ employeeId: employee.id, empNo: employee.empNo })),
      title,
      body,
    );

    await this.mapWithConcurrency(employees, 5, async (employee) => {
      try {
        if (employee.lineUserId || this.lineChannel.isOverrideEnabled) {
          const lineResult = await this.lineChannel.sendWithMeta(
            employee.lineUserId ?? '',
            `${title}\n${body}`,
            employee.empNo,
          );
          await this.saveLog(
            employee.id,
            'line',
            payload.type,
            `${title}: ${body}`.slice(0, 500),
            lineResult.success,
            'reminder',
            null,
            lineResult.isOverride,
            lineResult.overrideTarget,
          );
        }

        const fcmResult = fcmResults.get(employee.id) ?? {
          success: false,
          isOverride: false,
          overrideTarget: null,
        };
        await this.saveLog(
          employee.id,
          'fcm',
          payload.type,
          `${title}: ${body}`.slice(0, 500),
          fcmResult.success,
          'reminder',
          null,
          fcmResult.isOverride,
          fcmResult.overrideTarget,
        );

        if (employee.email) {
          const emailSuccess = await this.emailChannel.send(employee.email, title, body);
          await this.saveLog(
            employee.id,
            'email',
            payload.type,
            `${title}: ${body}`.slice(0, 500),
            emailSuccess,
            'reminder',
            null,
            false,
            null,
          );
        }
      } catch (error) {
        this.logger.error(`提醒通知發送失敗 (recipient: ${employee.id})`, error);
      }
    });
  }

  private async findRecipients(recipientIds: string[]): Promise<Employee[]> {
    if (recipientIds.length === 0) return [];
    return this.employeeRepo.find({
      where: { id: In(recipientIds) },
    });
  }

  private async mapWithConcurrency<T>(
    items: T[],
    limit: number,
    handler: (item: T) => Promise<void>,
  ): Promise<void> {
    for (let index = 0; index < items.length; index += limit) {
      await Promise.all(items.slice(index, index + limit).map((item) => handler(item)));
    }
  }

  private async saveLog(
    employeeId: string,
    channel: 'line' | 'fcm' | 'email',
    messageType: string,
    contentSummary: string,
    success: boolean,
    referenceType: string,
    referenceId: string | null,
    isOverride: boolean,
    overrideTarget: string | null,
  ): Promise<void> {
    const log = this.notificationLogRepo.create({
      employeeId,
      channel,
      messageType,
      contentSummary,
      referenceType,
      referenceId,
      deliveryStatus: success ? 'sent' : 'failed',
      isOverride,
      overrideTarget: overrideTarget ? overrideTarget.slice(0, 100) : null,
    });
    await this.notificationLogRepo.save(log);
  }
}
