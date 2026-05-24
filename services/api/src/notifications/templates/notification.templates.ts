import { RequestType } from '../../approval/interfaces/approval-flow.interface';

const REQUEST_TYPE_NAME: Record<RequestType, string> = {
  leave: '請假',
  overtime: '加班',
  makeup: '補卡',
};

export interface NotificationPayload {
  type: 'approval_request' | 'approved' | 'rejected' | 'cancelled';
  requestType: RequestType;
  applicantName: string;
  summary: string;
}

export interface ReminderPayload {
  type: 'clock_in_reminder' | 'clock_out_reminder' | 'anomaly_alert';
  employeeName?: string;
  date?: string;
  detail?: string;
}

export function buildNotificationMessage(payload: NotificationPayload): {
  title: string;
  body: string;
} {
  const typeName = REQUEST_TYPE_NAME[payload.requestType] ?? payload.requestType;

  switch (payload.type) {
    case 'approval_request':
      return {
        title: `${typeName}簽核通知`,
        body: `${payload.applicantName} 提交了${typeName}申請，請審核。\n${payload.summary}`,
      };
    case 'approved':
      return {
        title: `${typeName}已核准`,
        body: `您的${typeName}申請已核准。\n${payload.summary}`,
      };
    case 'rejected':
      return {
        title: `${typeName}已駁回`,
        body: `您的${typeName}申請已被駁回。\n${payload.summary}`,
      };
    case 'cancelled':
      return {
        title: `${typeName}已撤銷`,
        body: `${payload.applicantName} 已撤銷${typeName}申請。\n${payload.summary}`,
      };
  }
}

export function buildReminderMessage(payload: ReminderPayload): {
  title: string;
  body: string;
} {
  switch (payload.type) {
    case 'clock_in_reminder':
      return {
        title: '上班打卡提醒',
        body: `您今天尚未打上班卡，請記得打卡。`,
      };
    case 'clock_out_reminder':
      return {
        title: '下班打卡提醒',
        body: `您今天尚未打下班卡，請記得打卡。`,
      };
    case 'anomaly_alert':
      return {
        title: '出勤異常通知',
        body: payload.detail ?? '您有一筆出勤異常紀錄，請儘速處理。',
      };
  }
}
