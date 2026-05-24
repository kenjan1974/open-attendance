// ── 通用回應格式 ──────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface PageResponse<T> {
  success: boolean;
  data: T[];
  meta: { total: number; page: number; limit: number };
}

// ── 公司設定 ──────────────────────────────────────────────────
export interface CompanySettings {
  id: string;
  companyName: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  geoFenceRadius: number | null;
  wifiSsid: string | null;
  clockIpAllowlist: string | null;
  lineChannelId: string | null;
  hrDepartmentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateCompanySettingsPayload {
  companyName?: string;
  address?: string;
  lat?: number;
  lng?: number;
  geoFenceRadius?: number;
  wifiSsid?: string;
  clockIpAllowlist?: string;
  lineChannelId?: string;
  lineChannelSecret?: string;
  hrDepartmentId?: string;
}

// ── 部門 ──────────────────────────────────────────────────────
export interface Department {
  id: string;
  name: string;
  managerId: string | null;
  manager?: { id: string; name: string } | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDepartmentPayload {
  name: string;
  managerId?: string;
  isActive?: boolean;
}

export type UpdateDepartmentPayload = Partial<CreateDepartmentPayload>;

// ── 員工 ──────────────────────────────────────────────────────
export interface Employee {
  id: string;
  empNo: string;
  name: string;
  email: string | null;
  phone: string | null;
  departmentId: string | null;
  department?: Department | null;
  position: string | null;
  hireDate: string;
  shiftId: string | null;
  shift?: Shift | null;
  role: 1 | 2 | 3 | 4 | 99;
  status: "active" | "inactive";
  lineUserId: string | null;
  lineDisplayName: string | null;
  lineBindingAt: string | null;
  googleId: string | null;
  googleEmail: string | null;
  googleBindingAt: string | null;
  appleId: string | null;
  appleEmail: string | null;
  appleBindingAt: string | null;
  isTopManager: boolean;
  noClockRequired: boolean;
  monthlySalary: string | number | null;
  deputyId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmployeePayload {
  empNo: string;
  name: string;
  email?: string;
  phone?: string;
  departmentId?: string;
  position?: string;
  hireDate: string;
  shiftId?: string;
  role?: 1 | 2 | 3 | 4 | 99;
  password?: string;
  isTopManager?: boolean;
  noClockRequired?: boolean;
  monthlySalary?: number | null;
}

export interface UpdateEmployeePayload {
  empNo?: string;
  name?: string;
  email?: string;
  phone?: string;
  departmentId?: string;
  position?: string;
  hireDate?: string;
  shiftId?: string;
  role?: 1 | 2 | 3 | 4 | 99;
  isTopManager?: boolean;
  noClockRequired?: boolean;
  monthlySalary?: number | null;
  lineUserId?: string | null;
  lineDisplayName?: string | null;
  lineBindingAt?: string | null;
  googleId?: string | null;
  googleEmail?: string | null;
  googleBindingAt?: string | null;
  appleId?: string | null;
  appleEmail?: string | null;
  appleBindingAt?: string | null;
}

export interface QueryEmployeesParams {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  status?: "active" | "inactive";
  role?: 1 | 2 | 3 | 4 | 99;
}

// ── 班別 ──────────────────────────────────────────────────────
export interface Shift {
  id: string;
  name: string;
  shiftType: "fixed" | "flexible";
  startTime: string | null;
  endTime: string | null;
  flexMinutes: number | null;
  minHours: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateShiftPayload {
  name: string;
  shiftType: "fixed" | "flexible";
  startTime?: string;
  endTime?: string;
  flexMinutes?: number;
  minHours?: number;
  isDefault?: boolean;
}

export type UpdateShiftPayload = Partial<CreateShiftPayload>;

// ── 假別 ──────────────────────────────────────────────────────
export interface LeaveType {
  id: string;
  code: string | null;
  name: string;
  maxDays: number | null;
  minUnit: "hour" | "half_day" | "day";
  minUnitValue: number;
  payType: "full" | "half" | "unpaid";
  isBackendGranted: boolean;
  isContinuous: boolean;
  needsApproval: boolean;
  requiresAttachment: boolean;
  isPaid: boolean;
  isActive: boolean;
  approvalLevel: 1 | 2 | 3;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeaveTypePayload {
  code?: string;
  name: string;
  maxDays?: number;
  minUnit?: "hour" | "half_day" | "day";
  minUnitValue?: number;
  payType?: "full" | "half" | "unpaid";
  isBackendGranted?: boolean;
  isContinuous?: boolean;
  needsApproval?: boolean;
  requiresAttachment?: boolean;
  isPaid?: boolean;
  isActive?: boolean;
  approvalLevel?: 1 | 2 | 3;
  sortOrder?: number;
}

export type UpdateLeaveTypePayload = Partial<CreateLeaveTypePayload>;

// ── 年資規則 ──────────────────────────────────────────────────
export interface LeaveSeniorityRule {
  id: string;
  seniorityMonthsFrom: number;
  seniorityMonthsTo: number | null;
  daysEntitled: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeaveSeniorityRulePayload {
  seniorityMonthsFrom: number;
  seniorityMonthsTo?: number;
  daysEntitled: number;
}

export type UpdateLeaveSeniorityRulePayload =
  Partial<CreateLeaveSeniorityRulePayload>;

// ── 假期額度 ──────────────────────────────────────────────────
export interface LeaveBalance {
  id: string;
  employeeId: string;
  employee?: Employee;
  leaveTypeId: string;
  leaveType?: LeaveType;
  year: number;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  createdAt: string;
  updatedAt: string;
}

// ── 假日/行事曆 ───────────────────────────────────────────────
export interface Holiday {
  id: string;
  date: string;
  name: string;
  type: "national_holiday" | "company_holiday" | "makeup_workday";
  year: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHolidayPayload {
  date: string;
  name: string;
  type: "national_holiday" | "company_holiday" | "makeup_workday";
}



// ── 排班 ──────────────────────────────────────────────────────
export interface ScheduleAssignment {
  id: string;
  employeeId: string;
  employee?: Employee;
  date: string;
  shiftId: string;
  shift?: Shift;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SchedulePayload {
  employeeId: string;
  date: string;
  shiftId: string;
  note?: string | null;
}

// ── 資訊中心 / 公告 ──────────────────────────────────────────────
export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  isPublished: boolean;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementPayload {
  title?: string;
  content?: string;
  category?: string;
  isPublished?: boolean;
  publishedAt?: string | null;
  expiresAt?: string | null;
}

// ── 認證 ──────────────────────────────────────────────────────
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  employee: {
    id: string;
    empNo: string;
    name: string;
    role: number;
    lineUserId: string | null;
    noClockRequired: boolean;
  };
}

export interface MeResponse {
  id: string;
  empNo: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: number;
  status: string;
  departmentId: string | null;
  departmentName: string | null;
  shiftId: string | null;
  shiftName: string | null;
  lineUserId: string | null;
  lineDisplayName: string | null;
  hireDate: string;
  noClockRequired: boolean;
}

// ── 個人出勤 ──────────────────────────────────────────────────────
export type AttendanceMethod = "gps" | "wifi" | "remote";

export type AttendanceRecordStatus =
  | "normal"
  | "late"
  | "early_leave"
  | "absent"
  | "insufficient_hours"
  | "missing_clock_out"
  | "not_clocked";

export interface DayLeaveInfo {
  id: string;
  leaveTypeName: string;
  hours: number;
  unit: "hour" | "half_day" | "day";
  overallStatus: "pending" | "approved" | "rejected" | "cancelled";
  startDate: string;
  endDate: string;
}

export interface DayOvertimeInfo {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  hours: number;
  overtimeType: "weekday" | "weekend" | "holiday" | "typhoon";
  overallStatus: "pending" | "approved" | "rejected" | "cancelled";
}

export interface DayMakeupInfo {
  id: string;
  date: string;
  makeupTime: string;
  type: "clock_in" | "clock_out";
  overallStatus: "pending" | "approved" | "rejected" | "cancelled";
}

export interface TodayAttendance {
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  clockInMethod: AttendanceMethod | null;
  clockOutMethod: AttendanceMethod | null;
  isRemote: boolean;
  photoUrl: string | null;
  clockOutPhotoUrl: string | null;
  status: AttendanceRecordStatus;
}

export interface MonthlyAttendanceSummary {
  attendanceDays: number;
  lateTimes: number;
  earlyLeaveTimes: number;
  leaveHours: number;
  overtimeHours: number;
}

export interface AttendanceRecord {
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  clockInMethod: AttendanceMethod | null;
  clockOutMethod: AttendanceMethod | null;
  status: AttendanceRecordStatus;
  isRemote: boolean;
  photoUrl: string | null;
  clockOutPhotoUrl: string | null;
  workHours?: number;
  lateMinutes?: number | null;
  earlyLeaveMinutes?: number | null;
  leaves: DayLeaveInfo[];
  overtimeHours?: number;
}

export interface MonthlyAttendance {
  year: number;
  month: number;
  records: AttendanceRecord[];
  allLeaves: DayLeaveInfo[];
  allOvertimes: DayOvertimeInfo[];
  allMakeups: DayMakeupInfo[];
  summary: MonthlyAttendanceSummary;
}

// ── 請假單 ──────────────────────────────────────────────────────
export interface LeaveRequest {
  id: string;
  employeeId: string;
  employee?: Employee;
  leaveTypeId: string;
  leaveType?: LeaveType;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  unit: "hour" | "half_day" | "day";
  hours: number;
  reason: string | null;
  attachmentUrl: string | null;
  overallStatus: "pending" | "approved" | "rejected" | "cancelled";
  step1ApproverId: string | null;
  step1Approver?: Employee | null;
  step1Status: string | null;
  step1At: string | null;
  step1Note: string | null;
  step2ApproverId: string | null;
  step2Approver?: Employee | null;
  step2Status: string | null;
  step2At: string | null;
  step2Note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeaveRequestPayload {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  startTime?: string;
  endTime?: string;
  unit: "hour" | "half_day" | "day";
  hours?: number;
  miscarriageSubtype?:
    | "over_3_months"
    | "between_2_and_3_months"
    | "under_2_months";
  reason?: string;
  attachmentUrl?: string;
}

export type LeaveUnit = "hour" | "half_day" | "day";

export type MiscarriageSubtype =
  | "over_3_months"
  | "between_2_and_3_months"
  | "under_2_months";

export interface PreviewLeaveRequestPayload {
  leaveTypeId: string;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  unit: LeaveUnit;
  miscarriageSubtype?: MiscarriageSubtype;
}

export interface LeaveRequestPreview {
  leaveTypeId: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  unit: LeaveUnit;
  hours: number;
  chargeDays: number;
  workDays: number;
  calendarDays: number;
  autoFilledEndDate: boolean;
  isContinuous: boolean;
  requiresApproval: boolean;
  miscarriageSubtype?: MiscarriageSubtype | null;
  startTime?: string | null;
  endTime?: string | null;
}

// ── 加班單 ──────────────────────────────────────────────────────
export interface OvertimeRequest {
  id: string;
  employeeId: string;
  employee?: Employee;
  date: string;
  startTime: string;
  endTime: string;
  hours: number;
  reason: string | null;
  overtimeType: "weekday" | "weekend" | "holiday" | "typhoon";
  overallStatus: "pending" | "approved" | "rejected" | "cancelled";
  step1ApproverId: string | null;
  step1Approver?: Employee | null;
  step1Status: string | null;
  step1At: string | null;
  step1Note: string | null;
  step2ApproverId: string | null;
  step2Approver?: Employee | null;
  step2Status: string | null;
  step2At: string | null;
  step2Note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOvertimeRequestPayload {
  date: string;
  startTime: string;
  endTime: string;
  hours: number;
  overtimeType: "weekend" | "holiday" | "typhoon";
  reason?: string;
}

// ── 補卡單 ──────────────────────────────────────────────────────
export interface MakeupRequest {
  id: string;
  employeeId: string;
  employee?: Employee;
  date: string;
  makeupTime: string;
  type: "clock_in" | "clock_out";
  reason: string | null;
  overallStatus: "pending" | "approved" | "rejected" | "cancelled";
  step1ApproverId: string | null;
  step1Approver?: Employee | null;
  step1Status: string | null;
  step1At: string | null;
  step1Note: string | null;
  step2ApproverId: string | null;
  step2Approver?: Employee | null;
  step2Status: string | null;
  step2At: string | null;
  step2Note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMakeupRequestPayload {
  date: string;
  makeupTime: string;
  type: "clock_in" | "clock_out";
  reason?: string;
}

// ── 簽核彙整 ────────────────────────────────────────────────────
export interface PendingApprovalItem {
  id: string;
  requestType: "leave" | "overtime" | "makeup";
  employeeId: string;
  employeeName: string;
  currentStep: 1 | 2;
  createdAt: string;
  summary: string;
}

export interface ApprovalHistoryItem extends PendingApprovalItem {
  approvalStatus: "approved" | "rejected";
  actedAt: string;
}

export interface ApprovalHistoryApplicant {
  id: string;
  employeeNo: string;
  name: string;
}

// ── 報表 ────────────────────────────────────────────────────────
export interface DailyOverviewSummary {
  total: number;
  present: number;
  late: number;
  earlyLeave: number;
  absent: number;
  leave: number;
  notClockedIn: number;
}

export interface DailyOverviewRecord {
  employeeId: string;
  empNo: string;
  name: string;
  department: string | null;
  shift: string | null;
  clockIn: string | null;
  clockOut: string | null;
  status: string;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  method: string | null;
  isRemote: boolean;
  photoUrl: string | null;
  clockOutPhotoUrl: string | null;
}

export interface DailyOverviewResponse {
  date: string;
  summary: DailyOverviewSummary;
  records: DailyOverviewRecord[];
}

export interface LeaveBreakdownItem {
  leaveType: string;
  hours: number;
}

export interface MonthlyReportRecord {
  employeeId: string;
  empNo: string;
  name: string;
  department: string | null;
  shouldWorkDays: number;
  attendanceDays: number;
  absentDays: number;
  lateTimes: number;
  lateMinutes: number;
  earlyLeaveTimes: number;
  earlyLeaveMinutes: number;
  remoteDays: number;
  overtimeHours: number;
  totalMealAllowance: number;
  leaveHours: number;
  leaveBreakdown: LeaveBreakdownItem[];
}

export interface MonthlyReportResponse {
  year: number;
  month: number;
  workDays: number;
  records: MonthlyReportRecord[];
}

export interface PayrollRecord {
  employeeId: string;
  empNo: string;
  name: string;
  department: string | null;
  position: string | null;
  monthlySalary: number;
  dailySalary: number;
  hourlyRate: number;
  shouldWorkDays: number;
  actualWorkDays: number;
  lateDeductionUnits: number;
  earlyLeaveDeductionUnits: number;
  lateDeduction: number;
  earlyLeaveDeduction: number;
  unpaidLeaveHours: number;
  halfPayLeaveHours: number;
  fullPayLeaveHours: number;
  unpaidLeaveDeduction: number;
  halfPayLeaveDeduction: number;
  weekdayOvertimeHours: number;
  weekendOvertimeHours: number;
  holidayOvertimeHours: number;
  overtimePay: number;
  totalMealAllowance: number;
  estimatedNetSalary: number;
  remark: string;
  noClockRequired?: boolean;
}

export interface PayrollReportResponse {
  year: number;
  month: number;
  workDays: number;
  records: PayrollRecord[];
}

// ── 通知 ────────────────────────────────────────────────────────
export interface NotificationItem {
  id: string;
  employeeId: string;
  channel: "line" | "fcm" | "email";
  messageType: string;
  contentSummary: string | null;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  sentAt: string;
  deliveryStatus: string;
  createdAt: string;
}

// ── 異常管理 ────────────────────────────────────────────────────────
export interface AnomalyRecord {
  id: string;
  employeeId: string;
  empNo: string | null;
  employeeName: string | null;
  date: string;
  anomalyType: string;
  severity: "warning" | "critical";
  description: string | null;
  status: string;
  detectedAt: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionType: string | null;
  resolutionNote: string | null;
}

export interface AnomalyListResponse {
  data: AnomalyRecord[];
  meta: { total: number; page: number; limit: number };
}

export interface AnomalyStats {
  byType: Record<string, { pending: number; resolved: number; total: number }>;
  bySeverity: Array<{ severity: string; count: number }>;
  totalPending: number;
  totalResolved: number;
}

// ─── 年度統計 ───────────────────────────────────────────────────────────

export interface AnnualLeaveDetail {
  employeeId: string;
  empNo: string;
  name: string;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  usageRate: number;
}

export interface DepartmentStat {
  department: string;
  employeeCount: number;
  totalWorkDays: number;
  shouldAttend: number;
  actualAttend: number;
  attendanceRate: number;
}

export interface LeaveTypeStat {
  leaveType: string;
  totalDays: number;
  usedDays: number;
  usageRate: number;
}

export interface AnnualStatsResponse {
  year: number;
  totalWorkDays: number;
  annualLeave: {
    totalDays: number;
    usedDays: number;
    usageRate: number;
    details: AnnualLeaveDetail[];
  };
  departmentStats: DepartmentStat[];
  leaveTypeStats: LeaveTypeStat[];
}

// ─── 年度剩餘特休總表 ───────────────────────────────────────────────────

export interface AnnualLeaveRemainingRecord {
  employeeId: string;
  empNo: string;
  name: string;
  department: string | null;
  hireDate: string;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
}

export interface AnnualLeaveRemainingResponse {
  year: number;
  summary: {
    totalEmployees: number;
    totalDays: number;
    usedDays: number;
    remainingDays: number;
  };
  records: AnnualLeaveRemainingRecord[];
}

// ─── 自訂區間報表 ───────────────────────────────────────────────────────

export interface CustomRangeReportResponse {
  startDate: string;
  endDate: string;
  workDays: number;
  records: MonthlyReportRecord[];
}
