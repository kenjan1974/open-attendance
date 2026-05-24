export const ATTENDANCE_STATUS = {
  NORMAL: 'normal',
  LATE: 'late',
  EARLY_LEAVE: 'early_leave',
  ABSENT: 'absent',
  INSUFFICIENT_HOURS: 'insufficient_hours',
  MISSING_CLOCK_OUT: 'missing_clock_out',
} as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUS)[keyof typeof ATTENDANCE_STATUS];

export const ATTENDANCE_STATUS_VALUES = Object.values(ATTENDANCE_STATUS);

export const ATTENDANCE_RESPONSE_STATUS = {
  ...ATTENDANCE_STATUS,
  NOT_CLOCKED: 'not_clocked',
} as const;

export type AttendanceResponseStatus =
  (typeof ATTENDANCE_RESPONSE_STATUS)[keyof typeof ATTENDANCE_RESPONSE_STATUS];
