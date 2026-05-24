/**
 * 簽核步驟定義
 */
export interface ApprovalStep {
  /** 步驟序號 (1 or 2) */
  step: 1 | 2;
  /** 簽核人 employee ID */
  approverId: string;
}

/**
 * 簽核鏈定義
 */
export interface ApprovalFlow {
  /** 簽核步驟列表（1~2 步） */
  steps: ApprovalStep[];
  /** 最終核准後的通知對象 employee IDs */
  notifyOnComplete: string[];
}

/**
 * 申請單類型
 */
export type RequestType = 'leave' | 'overtime' | 'makeup';

/**
 * 簽核動作 DTO
 */
export interface ApproveActionDto {
  note?: string;
}

/**
 * 待簽核項目（跨三種單的彙整）
 */
export interface PendingApprovalItem {
  id: string;
  requestType: RequestType;
  employeeId: string;
  employeeName: string;
  /** 簽核步驟 */
  currentStep: 1 | 2;
  createdAt: Date;
  summary: string;
}

/**
 * 已簽核歷史項目（跨三種單的彙整）
 */
export interface ApprovalHistoryItem extends PendingApprovalItem {
  approvalStatus: 'approved' | 'rejected';
  actedAt: Date;
}

/**
 * 已簽核申請人篩選候選
 */
export interface ApprovalHistoryApplicant {
  id: string;
  employeeNo: string;
  name: string;
}
