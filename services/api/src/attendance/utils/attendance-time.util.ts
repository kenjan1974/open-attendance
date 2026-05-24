import type { LeaveRequest } from '../../leaves/entities/leave-request.entity';

const MORNING_HALF_START_MINUTES = 8 * 60 + 30;
const MORNING_HALF_END_MINUTES = 14 * 60;
const LEGACY_AFTERNOON_HALF_START_MINUTES = 13 * 60;
const AFTERNOON_HALF_START_MINUTES = 14 * 60;
const AFTERNOON_HALF_END_MINUTES = 18 * 60;

export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDateString(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return formatDate(date);
}

export function getTodayDateString(): string {
  return getDateString(0);
}

export function timeToMinutes(time?: string | null): number | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function normalizeTime(time?: string | null): string {
  const minutes = timeToMinutes(time);
  if (minutes === null) return '';
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function resolveHalfDayPeriod(
  leaveRequest: LeaveRequest,
  date: string,
  clockIn?: Date | null,
  clockOut?: Date | null,
): 'morning' | 'afternoon' | null {
  if (
    leaveRequest.unit !== 'half_day' ||
    leaveRequest.startDate !== date ||
    leaveRequest.endDate !== date
  ) {
    return null;
  }

  const startMinutes = timeToMinutes(leaveRequest.startTime);
  const endMinutes = timeToMinutes(leaveRequest.endTime);

  if (startMinutes !== null && endMinutes !== null) {
    if (startMinutes === MORNING_HALF_START_MINUTES && endMinutes === MORNING_HALF_END_MINUTES) {
      return 'morning';
    }

    if (
      (startMinutes === AFTERNOON_HALF_START_MINUTES ||
        startMinutes === LEGACY_AFTERNOON_HALF_START_MINUTES) &&
      endMinutes === AFTERNOON_HALF_END_MINUTES
    ) {
      return 'afternoon';
    }
  }

  if (!leaveRequest.startTime && !leaveRequest.endTime) {
    // 0424 前提交的半天假沒有 startTime/endTime，以打卡時間推斷上午/下午
    if (clockOut && clockOut.getHours() < 14) return 'afternoon';
    if (clockIn && clockIn.getHours() >= 13) return 'morning';
    return 'afternoon';
  }

  return null;
}
