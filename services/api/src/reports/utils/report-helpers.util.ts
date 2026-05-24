import type { Attendance } from '../../attendance/entities/attendance.entity';
import type { Shift } from '../../shifts/entities/shift.entity';
import type { LeaveRequest } from '../../leaves/entities/leave-request.entity';
import type { HolidayMaps, WorkCalendarService } from '../../calendar/work-calendar.service';
import {
  type HalfDayLeaveContext,
  computeExpectedClockOut,
  computeLateMinutes,
} from '../../attendance/anomaly-detection.service';
import { resolveHalfDayPeriod } from '../../attendance/utils/attendance-time.util';

export function todayString(): string {
  return new Date().toISOString().split('T')[0];
}

export function monthRange(year: number, month: number): { startDate: string; endDate: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const startDate = `${year}-${pad(month)}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${pad(month)}-${pad(lastDay)}`;
  return { startDate, endDate };
}

export function groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(item);
  }
  return map;
}

export function aggregateLeaveBreakdown(
  leaves: LeaveRequest[],
): Array<{ leaveType: string; hours: number }> {
  const map = new Map<string, number>();
  for (const l of leaves) {
    const name = l.leaveType?.name ?? '未知';
    map.set(name, (map.get(name) ?? 0) + Number(l.hours ?? 0));
  }
  return Array.from(map.entries()).map(([leaveType, hours]) => ({ leaveType, hours }));
}

/** 從當日假單清單計算半天假上下文（純同步，不需 DB） */
export function buildHalfDayContext(
  leaveRequests: LeaveRequest[],
  date: string,
  clockIn?: Date | null,
  clockOut?: Date | null,
): HalfDayLeaveContext {
  let hasMorningHalfLeave = false;
  let hasAfternoonHalfLeave = false;
  for (const lv of leaveRequests) {
    const period = resolveHalfDayPeriod(lv, date, clockIn, clockOut);
    if (period === 'morning') hasMorningHalfLeave = true;
    if (period === 'afternoon') hasAfternoonHalfLeave = true;
  }
  return { hasMorningHalfLeave, hasAfternoonHalfLeave };
}

/**
 * 即時計算單筆出勤紀錄的遲到/早退分鐘數，與 attendance-query.service 邏輯一致。
 * 非工作日或無 clockIn 時回傳 { 0, 0 }。
 */
export function computeRecordStats(
  att: Pick<Attendance, 'clockIn' | 'clockOut' | 'date'>,
  shift: Pick<Shift, 'startTime'> | null,
  leaveRequests: LeaveRequest[],
  isNonWork: boolean,
): { lateMinutes: number; earlyLeaveMinutes: number } {
  if (!att.clockIn || !shift?.startTime || isNonWork) {
    return { lateMinutes: 0, earlyLeaveMinutes: 0 };
  }
  const halfDay = buildHalfDayContext(leaveRequests, att.date, att.clockIn, att.clockOut);
  const lateMinutes = computeLateMinutes(att.clockIn, shift.startTime, halfDay);
  let earlyLeaveMinutes = 0;
  if (att.clockOut) {
    const expectedOut = computeExpectedClockOut(att.clockIn, shift, halfDay);
    earlyLeaveMinutes =
      att.clockOut < expectedOut
        ? Math.floor((expectedOut.getTime() - att.clockOut.getTime()) / 60000)
        : 0;
  }
  return { lateMinutes, earlyLeaveMinutes };
}

export function computeActualOvertimeHours(
  atts: Attendance[],
  approvedOTDates: Set<string>,
  maps: HolidayMaps,
  workCalendar: Pick<WorkCalendarService, 'classifyDate'>,
): { weekday: number; weekend: number; holiday: number } {
  let weekday = 0;
  let weekend = 0;
  let holiday = 0;
  for (const a of atts) {
    const hours = Number(a.overtimeHours ?? 0);
    if (hours <= 0) continue;
    const type = workCalendar.classifyDate(a.date, maps);
    if (type === 'weekday') {
      weekday += hours;
    } else if (approvedOTDates.has(`${a.employeeId}:${a.date}`)) {
      if (type === 'holiday') holiday += hours;
      else weekend += hours;
    }
  }
  return { weekday, weekend, holiday };
}
