export const LEAVE_UNITS = ['hour', 'half_day', 'day'] as const;

export type LeaveUnit = (typeof LEAVE_UNITS)[number];

export const MISCARRIAGE_SUBTYPES = [
  'over_3_months',
  'between_2_and_3_months',
  'under_2_months',
] as const;

export type MiscarriageSubtype = (typeof MISCARRIAGE_SUBTYPES)[number];

export const LEAVE_UNIT_ORDER: Record<LeaveUnit, number> = {
  hour: 0,
  half_day: 1,
  day: 2,
};

export const FIXED_CONTINUOUS_LEAVE_DAYS: Partial<Record<string, number>> = {
  maternity_leave: 56,
};

export const MISCARRIAGE_SUBTYPE_DAYS: Record<MiscarriageSubtype, number> = {
  over_3_months: 28,
  between_2_and_3_months: 7,
  under_2_months: 5,
};
