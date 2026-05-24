import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { AppDataSource } from '../src/database/data-source';
import { In } from 'typeorm';
import { WorkCalendarService, type HolidayMaps } from '../src/calendar/work-calendar.service';
import { Holiday } from '../src/holidays/entities/holiday.entity';
import { Employee } from '../src/employees/entities/employee.entity';
import { LeaveBalance } from '../src/leaves/entities/leave-balance.entity';
import { LeaveRequest } from '../src/leaves/entities/leave-request.entity';
import { LeaveType } from '../src/leaves/entities/leave-type.entity';
import { LeaveCalculationService } from '../src/leaves/leave-calculation.service';
import {
  MISCARRIAGE_SUBTYPE_DAYS,
  type MiscarriageSubtype,
} from '../src/leaves/leave-request.types';

type BalanceKey = `${string}:${string}:${number}`;
type PayrollKey = `${string}:${string}`;

interface CliOptions {
  apply: boolean;
  year?: number;
  output?: string;
  help: boolean;
}

interface RequestDiff {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  leaveTypeCode: string | null;
  leaveTypeName: string;
  overallStatus: string;
  startDate: string;
  newStartDate: string;
  oldEndDate: string;
  newEndDate: string;
  oldHours: number;
  newHours: number;
  oldStartTime: string | null;
  newStartTime: string | null;
  oldEndTime: string | null;
  newEndTime: string | null;
  oldMiscarriageSubtype: MiscarriageSubtype | null;
  newMiscarriageSubtype: MiscarriageSubtype | null;
}

interface LoadedLeaveRequest {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  hours: number;
  startTime: string | null;
  endTime: string | null;
  unit: 'hour' | 'half_day' | 'day';
  reason: string | null;
  miscarriageSubtype: MiscarriageSubtype | null;
  overallStatus: string;
  createdAt: Date;
  leaveType: LeaveType | null;
}

interface BalanceDiff {
  employeeId: string;
  leaveTypeId: string;
  year: number;
  beforeUsedDays: number;
  afterUsedDays: number;
  deltaDays: number;
}

interface PayrollBucket {
  unpaidHours: number;
  halfPayHours: number;
}

interface PayrollDiff {
  employeeId: string;
  empNo: string;
  name: string;
  month: string;
  hourlyRate: number;
  oldUnpaidLeaveHours: number;
  newUnpaidLeaveHours: number;
  oldHalfPayLeaveHours: number;
  newHalfPayLeaveHours: number;
  oldUnpaidLeaveDeduction: number;
  newUnpaidLeaveDeduction: number;
  oldHalfPayLeaveDeduction: number;
  newHalfPayLeaveDeduction: number;
}

interface UnresolvedRequest {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  leaveTypeCode: string | null;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  unit: string;
  hours: number;
  miscarriageSubtype: MiscarriageSubtype | null;
  reason: string;
}

interface MissingBalanceRow {
  employeeId: string;
  leaveTypeId: string;
  year: number;
  computedUsedDays: number;
}

interface ReconciliationReport {
  generatedAt: string;
  dryRun: boolean;
  scope: { year?: number };
  summary: {
    scannedRequests: number;
    changedRequests: number;
    unresolvedRequests: number;
    balanceDiffs: number;
    payrollDiffs: number;
    missingBalanceRows: number;
  };
  requestDiffs: RequestDiff[];
  balanceDiffs: BalanceDiff[];
  payrollDiffs: PayrollDiff[];
  unresolvedRequests: UnresolvedRequest[];
  missingBalanceRows: MissingBalanceRow[];
}

function parseCliArgs(argv: string[]): CliOptions {
  const options: CliOptions = { apply: false, help: false };

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--apply') {
      options.apply = true;
      continue;
    }
    if (token === '--help' || token === '-h') {
      options.help = true;
      continue;
    }
    if (token === '--year') {
      const next = argv[index + 1];
      if (!next) throw new Error('--year 需要帶年份，例如 --year 2026');
      options.year = Number(next);
      index += 1;
      continue;
    }
    if (token === '--output') {
      const next = argv[index + 1];
      if (!next) throw new Error('--output 需要帶檔案路徑');
      options.output = next;
      index += 1;
      continue;
    }
    throw new Error(`未知參數：${token}`);
  }

  if (options.year != null && !Number.isInteger(options.year)) {
    throw new Error('--year 必須是整數年份');
  }

  return options;
}

function printHelp() {
  console.log(`
請假資料回補 / 對帳腳本

用法：
  npm run leave:reconcile -- [--year 2026] [--output ./tmp/report.json]
  npm run leave:reconcile -- --apply [--year 2026] [--output ./tmp/report.json]

說明：
  - 預設為 dry-run，只計算差異並輸出摘要 / 報表，不會寫回資料庫。
  - 加上 --apply 才會更新 leave_requests.hours / end_date / time / miscarriage_subtype
    與 leave_balances.used_days。
  - 如遇到無法推斷的舊流產假子類型，會列入 unresolvedRequests，需人工處理。
`);
}

function diffDaysInclusive(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
}

function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function toDateString(value: unknown): string {
  if (value instanceof Date) {
    return formatLocalDate(value);
  }

  const text = String(value ?? '');
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.slice(0, 10);
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`無法解析日期：${text}`);
  }
  return formatLocalDate(parsed);
}

function shiftDate(dateStr: string, days: number): string {
  const next = new Date(`${dateStr}T00:00:00`);
  next.setDate(next.getDate() + days);
  return formatLocalDate(next);
}

function normalizeTimeString(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/^(\d{2}:\d{2})/);
  return match?.[1] ?? value;
}

function inferMiscarriageSubtype(
  request: Pick<LoadedLeaveRequest, 'miscarriageSubtype' | 'startDate' | 'endDate'>,
): MiscarriageSubtype | null {
  if (request.miscarriageSubtype) return request.miscarriageSubtype;
  const durationDays = diffDaysInclusive(request.startDate, request.endDate);
  const entry = Object.entries(MISCARRIAGE_SUBTYPE_DAYS).find(([, days]) => days === durationDays);
  return (entry?.[0] as MiscarriageSubtype | undefined) ?? null;
}

function listMonthKeys(startDate: string, endDate: string): string[] {
  const keys: string[] = [];
  const cursor = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  cursor.setDate(1);
  end.setDate(1);

  while (cursor <= end) {
    keys.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`);
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return keys;
}

function normalizeLegacyHalfDayWindow(
  startTime: string | null,
  endTime: string | null,
): { startTime: string; endTime: string } {
  const anchor = startTime ?? endTime;
  if (!anchor) {
    return { startTime: '08:30', endTime: '14:00' };
  }

  const hour = Number(anchor.split(':')[0] ?? '0');
  if (hour >= 12) {
    return { startTime: '14:00', endTime: '18:00' };
  }

  return { startTime: '08:30', endTime: '14:00' };
}

function isFixedContinuousLeave(code: string | null): boolean {
  return code === 'maternity_leave' || code === 'miscarriage_leave';
}

async function loadHolidayMapsCached(
  startDate: string,
  endDate: string,
  workCalendar: WorkCalendarService,
  cache: Map<string, HolidayMaps>,
): Promise<HolidayMaps> {
  const startYear = Number(startDate.slice(0, 4));
  const endYear = Number(endDate.slice(0, 4));
  const years = Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index);
  const cacheKey = years.join(',');
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const maps = await workCalendar.loadHolidayMapsForYears(years);
  cache.set(cacheKey, maps);
  return maps;
}

async function normalizeLegacyDayRange(
  request: LoadedLeaveRequest,
  leaveType: LeaveType,
  workCalendar: WorkCalendarService,
  cache: Map<string, HolidayMaps>,
): Promise<{ startDate: string; endDate: string }> {
  if (request.unit !== 'day' || isFixedContinuousLeave(leaveType.code)) {
    return { startDate: request.startDate, endDate: request.endDate };
  }

  const maps = await loadHolidayMapsCached(request.startDate, request.endDate, workCalendar, cache);
  let startDate = request.startDate;
  let endDate = request.endDate;

  while (startDate <= endDate && workCalendar.isNonWorkDayWith(startDate, maps)) {
    startDate = shiftDate(startDate, 1);
  }
  while (endDate >= startDate && workCalendar.isNonWorkDayWith(endDate, maps)) {
    endDate = shiftDate(endDate, -1);
  }

  if (startDate > endDate) {
    throw new Error('請假區間內無可扣抵工作日');
  }

  return { startDate, endDate };
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundToThreeDecimals(value: number): number {
  return Math.round(value * 1000) / 1000;
}

async function hasColumn(tableName: string, columnName: string): Promise<boolean> {
  const rows = await AppDataSource.query(
    `
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = $1
        AND column_name = $2
      LIMIT 1
    `,
    [tableName, columnName],
  );
  return rows.length > 0;
}

function balanceKey(employeeId: string, leaveTypeId: string, year: number): BalanceKey {
  return `${employeeId}:${leaveTypeId}:${year}`;
}

function payrollKey(employeeId: string, month: string): PayrollKey {
  return `${employeeId}:${month}`;
}

function accumulatePayrollHours(
  target: Map<PayrollKey, PayrollBucket>,
  employeeId: string,
  startDate: string,
  endDate: string,
  payType: LeaveType['payType'],
  hours: number,
) {
  if (payType !== 'unpaid' && payType !== 'half') return;
  for (const month of listMonthKeys(startDate, endDate)) {
    const key = payrollKey(employeeId, month);
    const current = target.get(key) ?? { unpaidHours: 0, halfPayHours: 0 };
    if (payType === 'unpaid') current.unpaidHours += hours;
    if (payType === 'half') current.halfPayHours += hours;
    target.set(key, current);
  }
}

function hasRequestDiff(diff: RequestDiff): boolean {
  return (
    diff.startDate !== diff.newStartDate ||
    diff.oldHours !== diff.newHours ||
    diff.oldEndDate !== diff.newEndDate ||
    diff.oldStartTime !== diff.newStartTime ||
    diff.oldEndTime !== diff.newEndTime ||
    diff.oldMiscarriageSubtype !== diff.newMiscarriageSubtype
  );
}

function buildRequestIdentityKey(input: {
  employeeId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  unit: string;
  startTime: string | null;
  endTime: string | null;
  overallStatus: string;
}): string {
  return [
    input.employeeId,
    input.leaveTypeId,
    input.startDate,
    input.endDate,
    input.unit,
    input.startTime ?? '',
    input.endTime ?? '',
    input.overallStatus,
  ].join('|');
}

async function loadLeaveRequests(
  year: number | undefined,
  includeMiscarriageSubtype: boolean,
): Promise<LoadedLeaveRequest[]> {
  const params: unknown[] = [];
  let whereClause = '';

  if (year != null) {
    params.push(year);
    whereClause = 'WHERE EXTRACT(YEAR FROM request.start_date) = $1';
  }

  const rows = await AppDataSource.query(
    `
      SELECT
        request.id AS request_id,
        request.employee_id AS request_employee_id,
        request.leave_type_id AS request_leave_type_id,
        request.start_date::text AS request_start_date,
        request.end_date::text AS request_end_date,
        request.hours AS request_hours,
        request.start_time AS request_start_time,
        request.end_time AS request_end_time,
        request.unit AS request_unit,
        request.reason AS request_reason,
        ${includeMiscarriageSubtype ? 'request.miscarriage_subtype' : 'NULL'} AS request_miscarriage_subtype,
        request.overall_status AS request_overall_status,
        request.created_at AS request_created_at,
        leave_type.id AS leave_type_id,
        leave_type.code AS leave_type_code,
        leave_type.name AS leave_type_name,
        leave_type.max_days AS leave_type_max_days,
        leave_type.min_unit AS leave_type_min_unit,
        leave_type.min_unit_value AS leave_type_min_unit_value,
        leave_type.pay_type AS leave_type_pay_type,
        leave_type.is_backend_granted AS leave_type_is_backend_granted,
        leave_type.is_continuous AS leave_type_is_continuous,
        leave_type.needs_approval AS leave_type_needs_approval,
        leave_type.requires_attachment AS leave_type_requires_attachment,
        leave_type.is_paid AS leave_type_is_paid,
        leave_type.is_active AS leave_type_is_active,
        leave_type.approval_level AS leave_type_approval_level,
        leave_type.sort_order AS leave_type_sort_order,
        leave_type.created_at AS leave_type_created_at,
        leave_type.updated_at AS leave_type_updated_at
      FROM leave_requests request
      LEFT JOIN leave_types leave_type ON leave_type.id = request.leave_type_id
      ${whereClause}
      ORDER BY request.start_date ASC, request.created_at ASC
    `,
    params,
  );

  return rows.map((row: Record<string, unknown>) => ({
    id: String(row.request_id),
    employeeId: String(row.request_employee_id),
    leaveTypeId: String(row.request_leave_type_id),
    startDate: toDateString(row.request_start_date),
    endDate: toDateString(row.request_end_date),
    hours: Number(row.request_hours ?? 0),
    startTime:
      row.request_start_time == null ? null : normalizeTimeString(String(row.request_start_time)),
    endTime:
      row.request_end_time == null ? null : normalizeTimeString(String(row.request_end_time)),
    unit: String(row.request_unit) as LoadedLeaveRequest['unit'],
    reason: row.request_reason == null ? null : String(row.request_reason),
    miscarriageSubtype:
      row.request_miscarriage_subtype == null
        ? null
        : (String(row.request_miscarriage_subtype) as MiscarriageSubtype),
    overallStatus: String(row.request_overall_status),
    createdAt: new Date(String(row.request_created_at)),
    leaveType:
      row.leave_type_id == null
        ? null
        : ({
            id: String(row.leave_type_id),
            code: row.leave_type_code == null ? null : String(row.leave_type_code),
            name: String(row.leave_type_name ?? ''),
            maxDays: row.leave_type_max_days == null ? null : Number(row.leave_type_max_days),
            minUnit: String(row.leave_type_min_unit ?? 'day') as LeaveType['minUnit'],
            minUnitValue: Number(row.leave_type_min_unit_value ?? 1),
            payType: String(row.leave_type_pay_type ?? 'full') as LeaveType['payType'],
            isBackendGranted: Boolean(row.leave_type_is_backend_granted),
            isContinuous: Boolean(row.leave_type_is_continuous),
            needsApproval: Boolean(row.leave_type_needs_approval),
            requiresAttachment: Boolean(row.leave_type_requires_attachment),
            isPaid: Boolean(row.leave_type_is_paid),
            isActive: Boolean(row.leave_type_is_active),
            approvalLevel: Number(row.leave_type_approval_level ?? 1),
            sortOrder: Number(row.leave_type_sort_order ?? 0),
            createdAt: new Date(String(row.leave_type_created_at)),
            updatedAt: new Date(String(row.leave_type_updated_at)),
          } as LeaveType),
  }));
}

async function maybeWriteReport(report: ReconciliationReport, output?: string) {
  if (!output) return;
  const fullPath = resolve(process.cwd(), output);
  await mkdir(dirname(fullPath), { recursive: true });
  await writeFile(fullPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`報表已寫入：${fullPath}`);
}

function printSummary(report: ReconciliationReport) {
  console.log('');
  console.log(report.dryRun ? '=== Dry-run 摘要 ===' : '=== 已套用回補 ===');
  console.log(`掃描請假單：${report.summary.scannedRequests}`);
  console.log(`請假單異動：${report.summary.changedRequests}`);
  console.log(`餘額異動：${report.summary.balanceDiffs}`);
  console.log(`薪資差異：${report.summary.payrollDiffs}`);
  console.log(`未解決請假單：${report.summary.unresolvedRequests}`);
  console.log(`缺少 leave_balance rows：${report.summary.missingBalanceRows}`);

  if (report.unresolvedRequests.length > 0) {
    console.log('');
    console.log('未解決請假單（前 10 筆）：');
    for (const item of report.unresolvedRequests.slice(0, 10)) {
      console.log(
        `- ${item.id} ${item.leaveTypeName} ${item.startDate}~${item.endDate}：${item.reason}`,
      );
    }
  }
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  await AppDataSource.initialize();
  try {
    const leaveBalanceRepo = AppDataSource.getRepository(LeaveBalance);
    const holidayRepo = AppDataSource.getRepository(Holiday);
    const employeeRepo = AppDataSource.getRepository(Employee);

    const hasMiscarriageSubtypeColumn = await hasColumn('leave_requests', 'miscarriage_subtype');
    if (options.apply && !hasMiscarriageSubtypeColumn) {
      throw new Error(
        '目前資料庫尚未有 leave_requests.miscarriage_subtype 欄位，請先執行 migration:run。',
      );
    }

    const workCalendar = new WorkCalendarService(holidayRepo);
    const calculationService = new LeaveCalculationService(workCalendar);

    const requests = await loadLeaveRequests(options.year, hasMiscarriageSubtypeColumn);

    const requestDiffs: RequestDiff[] = [];
    const unresolvedRequests: UnresolvedRequest[] = [];
    const recomputedBalances = new Map<BalanceKey, number>();
    const oldPayrollBuckets = new Map<PayrollKey, PayrollBucket>();
    const newPayrollBuckets = new Map<PayrollKey, PayrollBucket>();
    const holidayMapsCache = new Map<string, HolidayMaps>();
    const countedBalanceRequests = new Set<string>();
    const countedOldPayrollRequests = new Set<string>();
    const countedNewPayrollRequests = new Set<string>();

    for (const request of requests) {
      const leaveType = request.leaveType;
      if (!leaveType) {
        unresolvedRequests.push({
          id: request.id,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          leaveTypeCode: null,
          leaveTypeName: '未知假別',
          startDate: request.startDate,
          endDate: request.endDate,
          unit: request.unit,
          hours: Number(request.hours ?? 0),
          miscarriageSubtype: request.miscarriageSubtype,
          reason: '缺少 leaveType 關聯',
        });
        continue;
      }

      const resolvedMiscarriageSubtype =
        leaveType.code === 'miscarriage_leave' ? inferMiscarriageSubtype(request) : null;
      if (leaveType.code === 'miscarriage_leave' && resolvedMiscarriageSubtype == null) {
        unresolvedRequests.push({
          id: request.id,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          leaveTypeCode: leaveType.code,
          leaveTypeName: leaveType.name,
          startDate: request.startDate,
          endDate: request.endDate,
          unit: request.unit,
          hours: Number(request.hours ?? 0),
          miscarriageSubtype: request.miscarriageSubtype,
          reason: '無法從既有起訖日推斷流產假子類型',
        });
        continue;
      }

      try {
        const normalizedDateRange = await normalizeLegacyDayRange(
          request,
          leaveType,
          workCalendar,
          holidayMapsCache,
        );
        const normalizedHalfDayWindow =
          request.unit === 'half_day'
            ? normalizeLegacyHalfDayWindow(request.startTime, request.endTime)
            : null;

        const recalculated = await calculationService.calculate(leaveType, {
          startDate: normalizedDateRange.startDate,
          endDate: normalizedDateRange.endDate,
          startTime: normalizedHalfDayWindow?.startTime ?? request.startTime ?? undefined,
          endTime: normalizedHalfDayWindow?.endTime ?? request.endTime ?? undefined,
          unit: request.unit,
          miscarriageSubtype: resolvedMiscarriageSubtype ?? undefined,
        });

        const diff: RequestDiff = {
          id: request.id,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          leaveTypeCode: leaveType.code,
          leaveTypeName: leaveType.name,
          overallStatus: request.overallStatus,
          startDate: request.startDate,
          newStartDate: recalculated.startDate,
          oldEndDate: request.endDate,
          newEndDate: recalculated.endDate,
          oldHours: Number(request.hours ?? 0),
          newHours: Number(recalculated.hours ?? 0),
          oldStartTime: request.startTime,
          newStartTime: recalculated.startTime,
          oldEndTime: request.endTime,
          newEndTime: recalculated.endTime,
          oldMiscarriageSubtype: request.miscarriageSubtype,
          newMiscarriageSubtype: resolvedMiscarriageSubtype,
        };

        if (hasRequestDiff(diff)) {
          requestDiffs.push(diff);
        }

        const requestYear = Number(recalculated.startDate.slice(0, 4));
        const originalIdentityKey = buildRequestIdentityKey({
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          startDate: request.startDate,
          endDate: request.endDate,
          unit: request.unit,
          startTime: request.startTime,
          endTime: request.endTime,
          overallStatus: request.overallStatus,
        });

        if (request.overallStatus === 'pending' || request.overallStatus === 'approved') {
          if (!countedBalanceRequests.has(originalIdentityKey)) {
            countedBalanceRequests.add(originalIdentityKey);
            const key = balanceKey(request.employeeId, request.leaveTypeId, requestYear);
            recomputedBalances.set(
              key,
              (recomputedBalances.get(key) ?? 0) + recalculated.chargeDays,
            );
          }
        }

        if (request.overallStatus === 'approved') {
          if (!countedOldPayrollRequests.has(originalIdentityKey)) {
            countedOldPayrollRequests.add(originalIdentityKey);
            accumulatePayrollHours(
              oldPayrollBuckets,
              request.employeeId,
              request.startDate,
              request.endDate,
              leaveType.payType,
              Number(request.hours ?? 0),
            );
          }
          if (!countedNewPayrollRequests.has(originalIdentityKey)) {
            countedNewPayrollRequests.add(originalIdentityKey);
            accumulatePayrollHours(
              newPayrollBuckets,
              request.employeeId,
              recalculated.startDate,
              recalculated.endDate,
              leaveType.payType,
              Number(recalculated.hours ?? 0),
            );
          }
        }
      } catch (error) {
        unresolvedRequests.push({
          id: request.id,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          leaveTypeCode: leaveType.code,
          leaveTypeName: leaveType.name,
          startDate: request.startDate,
          endDate: request.endDate,
          unit: request.unit,
          hours: Number(request.hours ?? 0),
          miscarriageSubtype: request.miscarriageSubtype,
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const scopedYears = new Set<number>();
    for (const key of recomputedBalances.keys()) {
      scopedYears.add(Number(key.split(':')[2]));
    }
    if (options.year != null) scopedYears.add(options.year);

    const balanceQb = leaveBalanceRepo.createQueryBuilder('balance').orderBy('balance.year', 'ASC');
    if (scopedYears.size > 0) {
      balanceQb.where('balance.year IN (:...years)', { years: [...scopedYears] });
    }
    const balanceRows = await balanceQb.getMany();

    const balanceDiffs: BalanceDiff[] = [];
    const missingBalanceRows: MissingBalanceRow[] = [];
    const existingBalanceKeys = new Set<BalanceKey>();
    const managedLeaveTypeYears = new Set(
      balanceRows.map((row) => `${row.leaveTypeId}:${row.year}`),
    );

    for (const balance of balanceRows) {
      const key = balanceKey(balance.employeeId, balance.leaveTypeId, balance.year);
      existingBalanceKeys.add(key);
      const beforeUsedDays = Number(balance.usedDays ?? 0);
      const afterUsedDays = roundToOneDecimal(recomputedBalances.get(key) ?? 0);
      if (beforeUsedDays !== afterUsedDays) {
        balanceDiffs.push({
          employeeId: balance.employeeId,
          leaveTypeId: balance.leaveTypeId,
          year: balance.year,
          beforeUsedDays,
          afterUsedDays,
          deltaDays: roundToThreeDecimals(afterUsedDays - beforeUsedDays),
        });
      }
    }

    for (const [key, usedDays] of recomputedBalances.entries()) {
      if (existingBalanceKeys.has(key)) continue;
      const [employeeId, leaveTypeId, yearStr] = key.split(':');
      if (!managedLeaveTypeYears.has(`${leaveTypeId}:${yearStr}`)) continue;
      missingBalanceRows.push({
        employeeId,
        leaveTypeId,
        year: Number(yearStr),
        computedUsedDays: roundToOneDecimal(usedDays),
      });
    }

    const payrollEmployeeIds = new Set<string>();
    for (const key of oldPayrollBuckets.keys()) payrollEmployeeIds.add(key.split(':')[0]);
    for (const key of newPayrollBuckets.keys()) payrollEmployeeIds.add(key.split(':')[0]);
    const employees = payrollEmployeeIds.size
      ? await employeeRepo.find({ where: { id: In(Array.from(payrollEmployeeIds)) } })
      : [];
    const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));

    const payrollKeys = new Set<PayrollKey>([
      ...oldPayrollBuckets.keys(),
      ...newPayrollBuckets.keys(),
    ]);
    const payrollDiffs: PayrollDiff[] = [];

    for (const key of payrollKeys) {
      const [employeeId, month] = key.split(':');
      const employee = employeeMap.get(employeeId);
      if (!employee) continue;
      const hourlyRate = employee.monthlySalary != null ? Number(employee.monthlySalary) / 240 : 0;
      const oldBucket = oldPayrollBuckets.get(key) ?? { unpaidHours: 0, halfPayHours: 0 };
      const newBucket = newPayrollBuckets.get(key) ?? { unpaidHours: 0, halfPayHours: 0 };

      const oldUnpaidLeaveDeduction =
        hourlyRate === 0 ? 0 : Math.round(oldBucket.unpaidHours * hourlyRate);
      const newUnpaidLeaveDeduction =
        hourlyRate === 0 ? 0 : Math.round(newBucket.unpaidHours * hourlyRate);
      const oldHalfPayLeaveDeduction =
        hourlyRate === 0 ? 0 : Math.round(oldBucket.halfPayHours * hourlyRate * 0.5);
      const newHalfPayLeaveDeduction =
        hourlyRate === 0 ? 0 : Math.round(newBucket.halfPayHours * hourlyRate * 0.5);

      if (
        oldBucket.unpaidHours !== newBucket.unpaidHours ||
        oldBucket.halfPayHours !== newBucket.halfPayHours ||
        oldUnpaidLeaveDeduction !== newUnpaidLeaveDeduction ||
        oldHalfPayLeaveDeduction !== newHalfPayLeaveDeduction
      ) {
        payrollDiffs.push({
          employeeId,
          empNo: employee.empNo,
          name: employee.name,
          month,
          hourlyRate: roundToThreeDecimals(hourlyRate),
          oldUnpaidLeaveHours: roundToThreeDecimals(oldBucket.unpaidHours),
          newUnpaidLeaveHours: roundToThreeDecimals(newBucket.unpaidHours),
          oldHalfPayLeaveHours: roundToThreeDecimals(oldBucket.halfPayHours),
          newHalfPayLeaveHours: roundToThreeDecimals(newBucket.halfPayHours),
          oldUnpaidLeaveDeduction,
          newUnpaidLeaveDeduction,
          oldHalfPayLeaveDeduction,
          newHalfPayLeaveDeduction,
        });
      }
    }

    const report: ReconciliationReport = {
      generatedAt: new Date().toISOString(),
      dryRun: !options.apply,
      scope: { year: options.year },
      summary: {
        scannedRequests: requests.length,
        changedRequests: requestDiffs.length,
        unresolvedRequests: unresolvedRequests.length,
        balanceDiffs: balanceDiffs.length,
        payrollDiffs: payrollDiffs.length,
        missingBalanceRows: missingBalanceRows.length,
      },
      requestDiffs,
      balanceDiffs,
      payrollDiffs,
      unresolvedRequests,
      missingBalanceRows,
    };

    if (options.apply) {
      await AppDataSource.transaction(async (manager) => {
        for (const diff of requestDiffs) {
          await manager.update(LeaveRequest, diff.id, {
            startDate: diff.newStartDate,
            endDate: diff.newEndDate,
            hours: diff.newHours,
            startTime: diff.newStartTime,
            endTime: diff.newEndTime,
            miscarriageSubtype: diff.newMiscarriageSubtype,
          });
        }

        for (const diff of balanceDiffs) {
          await manager.update(
            LeaveBalance,
            {
              employeeId: diff.employeeId,
              leaveTypeId: diff.leaveTypeId,
              year: diff.year,
            },
            { usedDays: diff.afterUsedDays },
          );
        }
      });
    }

    printSummary(report);
    await maybeWriteReport(report, options.output);

    if (!options.apply) {
      console.log('');
      console.log('未加 --apply，本次僅預覽差異，未寫回資料庫。');
    }
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
