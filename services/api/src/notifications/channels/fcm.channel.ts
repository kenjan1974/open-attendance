import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as admin from 'firebase-admin';
import { createPrivateKey } from 'crypto';

// Employee device entity from auth module
import { EmployeeDevice } from '../../auth/entities/employee-device.entity';

export interface FcmSendResult {
  success: boolean;
  isOverride: boolean;
  overrideTarget: string | null;
}

export interface FcmBatchRecipient {
  employeeId: string;
  empNo?: string;
}

const PERMANENT_TOKEN_FAILURE_CODES = new Set([
  'messaging/invalid-argument',
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
]);

export function normalizeFirebasePrivateKey(privateKey: string): string {
  const trimmed = privateKey.trim();
  const unquoted = trimmed.replace(/^(['"`])([\s\S]*)\1$/, '$2');
  const withNewlines = unquoted
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n');

  if (withNewlines.includes('-----BEGIN PRIVATE KEY-----')) {
    return withNewlines;
  }

  const decoded = Buffer.from(withNewlines, 'base64').toString('utf8').trim();
  if (decoded.includes('-----BEGIN PRIVATE KEY-----')) {
    return decoded.replace(/\r\n/g, '\n');
  }

  return withNewlines;
}

@Injectable()
export class FcmChannel implements OnModuleInit {
  private readonly logger = new Logger(FcmChannel.name);
  private firebaseReady = false;

  constructor(
    @InjectRepository(EmployeeDevice)
    private readonly deviceRepo: Repository<EmployeeDevice>,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey =
      this.config.get<string>('FIREBASE_PRIVATE_KEY')?.trim() ||
      this.config.get<string>('FIREBASE_PRIVATE_KEY_BASE64')?.trim();

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.warn(
        'FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY 未完整設定，FCM 推播停用',
      );
      return;
    }

    try {
      const normalizedPrivateKey = normalizeFirebasePrivateKey(privateKey);
      createPrivateKey(normalizedPrivateKey);

      if (admin.apps.length === 0) {
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId,
            clientEmail,
            privateKey: normalizedPrivateKey,
          }),
        });
      }

      this.firebaseReady = true;
      this.logger.log('Firebase Admin 初始化完成');
    } catch (error) {
      this.firebaseReady = false;
      this.logger.error(
        'Firebase Admin 初始化失敗：FIREBASE_PRIVATE_KEY 格式無法解析。請確認 Azure App Settings 使用完整 PEM、字面 \\n，或改用 FIREBASE_PRIVATE_KEY_BASE64。',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /** 是否啟用 override（非 production 且 ENABLED=true） */
  get isOverrideEnabled(): boolean {
    return (
      process.env.NODE_ENV !== 'production' &&
      this.config.get('NOTIFICATION_OVERRIDE_ENABLED') === 'true'
    );
  }

  async send(employeeId: string, title: string, body: string): Promise<boolean> {
    const result = await this.sendWithMeta(employeeId, title, body);
    return result.success;
  }

  async sendWithMeta(
    employeeId: string,
    title: string,
    body: string,
    empNo?: string,
    data?: Record<string, string>,
  ): Promise<FcmSendResult> {
    const isOverride = this.isOverrideEnabled;

    if (isOverride) {
      const overrideToken = this.config.get<string>('NOTIFICATION_OVERRIDE_FCM_TOKEN') ?? null;

      if (!overrideToken) {
        this.logger.warn(`FCM Override Token 未設定，略過發送。原員工編號: ${empNo ?? employeeId}`);
        return { success: false, isOverride: true, overrideTarget: null };
      }

      return this.sendToToken(
        overrideToken,
        `[TEST] ${title}`,
        `原員工編號：${empNo ?? employeeId}\n${body}`,
        data,
        true,
        overrideToken,
      );
    }

    // 正常模式：查詢所有裝置
    try {
      const devices = await this.deviceRepo.find({
        where: { employeeId, isActive: true },
      });

      if (devices.length === 0) return { success: false, isOverride: false, overrideTarget: null };

      let anySuccess = false;
      for (const device of devices) {
        const result = await this.sendToToken(
          device.deviceToken,
          title,
          body,
          data,
          false,
          null,
          device.id,
        );
        if (result.success) anySuccess = true;
      }
      return { success: anySuccess, isOverride: false, overrideTarget: null };
    } catch (error) {
      this.logger.error('FCM send error', error);
      return { success: false, isOverride: false, overrideTarget: null };
    }
  }

  async sendBatchWithMeta(
    recipients: FcmBatchRecipient[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<Map<string, FcmSendResult>> {
    const uniqueRecipients = Array.from(
      new Map(recipients.map((recipient) => [recipient.employeeId, recipient])).values(),
    );
    const results = new Map<string, FcmSendResult>();
    if (uniqueRecipients.length === 0) return results;

    const isOverride = this.isOverrideEnabled;
    if (isOverride) {
      const overrideToken = this.config.get<string>('NOTIFICATION_OVERRIDE_FCM_TOKEN') ?? null;
      await this.mapWithConcurrency(uniqueRecipients, 5, async (recipient) => {
        if (!overrideToken) {
          this.logger.warn(
            `FCM Override Token 未設定，略過發送。原員工編號: ${recipient.empNo ?? recipient.employeeId}`,
          );
          results.set(recipient.employeeId, {
            success: false,
            isOverride: true,
            overrideTarget: null,
          });
          return;
        }

        const result = await this.sendToToken(
          overrideToken,
          `[TEST] ${title}`,
          `原員工編號：${recipient.empNo ?? recipient.employeeId}\n${body}`,
          data,
          true,
          overrideToken,
        );
        results.set(recipient.employeeId, result);
      });
      return results;
    }

    try {
      const recipientIds = uniqueRecipients.map((recipient) => recipient.employeeId);
      const devices = await this.deviceRepo.find({
        where: { employeeId: In(recipientIds), isActive: true },
      });
      const devicesByEmployee = this.groupBy(devices, (device) => device.employeeId);

      await this.mapWithConcurrency(uniqueRecipients, 5, async (recipient) => {
        const employeeDevices = devicesByEmployee.get(recipient.employeeId) ?? [];
        if (employeeDevices.length === 0) {
          results.set(recipient.employeeId, {
            success: false,
            isOverride: false,
            overrideTarget: null,
          });
          return;
        }

        let anySuccess = false;
        for (const device of employeeDevices) {
          const result = await this.sendToToken(
            device.deviceToken,
            title,
            body,
            data,
            false,
            null,
            device.id,
          );
          if (result.success) anySuccess = true;
        }
        results.set(recipient.employeeId, {
          success: anySuccess,
          isOverride: false,
          overrideTarget: null,
        });
      });
    } catch (error) {
      this.logger.error('FCM batch send error', error);
      for (const recipient of uniqueRecipients) {
        results.set(recipient.employeeId, {
          success: false,
          isOverride: false,
          overrideTarget: null,
        });
      }
    }

    return results;
  }

  private async sendToToken(
    token: string,
    title: string,
    body: string,
    data: Record<string, string> | undefined,
    isOverride: boolean,
    overrideTarget: string | null,
    deviceId?: string,
  ): Promise<FcmSendResult> {
    if (!this.firebaseReady) {
      this.logger.warn('Firebase 未初始化，略過 FCM 發送');
      return { success: false, isOverride, overrideTarget };
    }

    try {
      await admin.messaging().send({
        token,
        notification: { title, body },
        data: data ?? {},
      });
      this.logger.log(
        `FCM 通知已發送${isOverride ? ' [OVERRIDE]' : ''} → token 末4碼: ...${token.slice(-4)}: ${title}`,
      );
      return { success: true, isOverride, overrideTarget };
    } catch (error) {
      const code =
        (error as { errorInfo?: { code?: string }; code?: string })?.errorInfo?.code ??
        (error as { code?: string })?.code;
      const tokenSuffix = `...${token.slice(-4)}`;

      if (code && PERMANENT_TOKEN_FAILURE_CODES.has(code) && !isOverride && deviceId) {
        try {
          await this.deviceRepo.update(deviceId, { isActive: false });
          this.logger.warn(
            `FCM token 已失效並停用 (${code}, token 末4碼: ${tokenSuffix}, deviceId: ${deviceId})`,
          );
        } catch (deactivateError) {
          this.logger.error(`停用失效 FCM 裝置失敗 (deviceId: ${deviceId})`, deactivateError);
        }
        return { success: false, isOverride, overrideTarget };
      }

      this.logger.error(`FCM 推送失敗 (token 末4碼: ${tokenSuffix})`, error);
      return { success: false, isOverride, overrideTarget };
    }
  }

  private groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
    const map = new Map<string, T[]>();
    for (const item of items) {
      const key = keyFn(item);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return map;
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
}
