import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface LineSendResult {
  success: boolean;
  isOverride: boolean;
  overrideTarget: string | null;
}

@Injectable()
export class LineChannel {
  private readonly logger = new Logger(LineChannel.name);
  private channelAccessToken: string | null;

  constructor(private readonly config: ConfigService) {
    this.channelAccessToken =
      this.config.get<string>('LINE_MESSAGING_CHANNEL_ACCESS_TOKEN') ?? null;
  }

  /** 是否啟用 override（非 production 且 ENABLED=true） */
  get isOverrideEnabled(): boolean {
    return (
      process.env.NODE_ENV !== 'production' &&
      this.config.get('NOTIFICATION_OVERRIDE_ENABLED') === 'true'
    );
  }

  async send(lineUserId: string, message: string): Promise<boolean> {
    const result = await this.sendWithMeta(lineUserId, message);
    return result.success;
  }

  async sendWithMeta(lineUserId: string, message: string, empNo?: string): Promise<LineSendResult> {
    if (!this.channelAccessToken) {
      this.logger.warn('LINE_MESSAGING_CHANNEL_ACCESS_TOKEN 未設定，跳過 LINE 通知');
      return { success: false, isOverride: false, overrideTarget: null };
    }

    const isOverride = this.isOverrideEnabled;
    const overrideTarget = isOverride
      ? (this.config.get<string>('NOTIFICATION_OVERRIDE_LINE_TARGET') ?? null)
      : null;

    const actualTarget = isOverride ? overrideTarget : lineUserId;
    const finalMessage = isOverride
      ? `[TEST 通知]\n原員工編號：${empNo ?? lineUserId}\n${'─'.repeat(20)}\n${message}`
      : message;

    if (!actualTarget) {
      this.logger.warn(`LINE 通知目標為空，略過發送。原 lineUserId: ${lineUserId}`);
      return { success: false, isOverride, overrideTarget: null };
    }

    try {
      const res = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.channelAccessToken}`,
        },
        body: JSON.stringify({
          to: actualTarget,
          messages: [{ type: 'text', text: finalMessage }],
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        this.logger.error(`LINE push failed: ${res.status} ${body}`);
        return { success: false, isOverride, overrideTarget };
      }

      this.logger.log(`LINE 通知已發送 → ${actualTarget}${isOverride ? ' [OVERRIDE]' : ''}`);
      return { success: true, isOverride, overrideTarget };
    } catch (error) {
      this.logger.error('LINE push error', error);
      return { success: false, isOverride, overrideTarget };
    }
  }
}
