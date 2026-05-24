export const ANOMALY_TYPE = {
  LATE: 'late',
  EARLY_LEAVE: 'early_leave',
  MISSING_CLOCK_IN: 'missing_clock_in',
  MISSING_CLOCK_OUT: 'missing_clock_out',
  MISSING_ATTENDANCE: 'missing_attendance',
  ABSENT: 'absent',
  GPS_ANOMALY: 'gps_anomaly',
  INSUFFICIENT_HOURS: 'insufficient_hours',
  WIFI_ANOMALY: 'wifi_anomaly',
  OVERTIME: 'overtime',
} as const;

export type AnomalyType = (typeof ANOMALY_TYPE)[keyof typeof ANOMALY_TYPE];

export const ANOMALY_TYPE_VALUES = Object.values(ANOMALY_TYPE);

export const ANOMALY_STATUS = {
  PENDING: 'pending',
  EXPLAINED: 'explained',
  APPROVED: 'approved',
  DISMISSED: 'dismissed',
  RESOLVED: 'resolved',
} as const;

export type AnomalyStatus = (typeof ANOMALY_STATUS)[keyof typeof ANOMALY_STATUS];

export const ANOMALY_STATUS_VALUES = Object.values(ANOMALY_STATUS);

export const ANOMALY_SEVERITY = {
  WARNING: 'warning',
  CRITICAL: 'critical',
} as const;

export type AnomalySeverity = (typeof ANOMALY_SEVERITY)[keyof typeof ANOMALY_SEVERITY];

export const ANOMALY_SEVERITY_VALUES = Object.values(ANOMALY_SEVERITY);
