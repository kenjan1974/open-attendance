import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnomalyRecord } from '../anomaly/entities/anomaly-record.entity';
import { Attendance } from './entities/attendance.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { ANOMALY_STATUS, ANOMALY_TYPE } from '../anomaly/anomaly.constants';
import type { AnomalySeverity, AnomalyType } from '../anomaly/anomaly.constants';
import { timeOfDayTW } from '../common/date-tw.util';

// ─── 常數（2026-04 新規則）────────────────────────────────
const WORK_DURATION_HOURS = 9.5; // 工時 8h + 午休 1.5h
const FLEX_CAP_MINUTES = 60; // effectiveStart 彈性上限：startTime + 60min（預設 08:30+60=09:30）
const FLEX_BUFFER_MINUTES = 6; // 緩衝：cap 之後再 5:59 秒內仍算正常（09:30:00–09:35:59）
const DINNER_BREAK_MINUTES = 30; // 加班前晚餐時間
const ANOMALY_UNIT_MINUTES = 30; // 每 30 分鐘 1 基數
const ANOMALY_UNIT_DAILY_MAX = 16; // 單日異常基數上限（8h × 2）
const MEAL_ALLOWANCE_AMOUNT = 200;
const MEAL_ALLOWANCE_MIN_OVERTIME_HOURS = 2; // 平日加班 >= 2h 給誤餐費
const HOLIDAY_MEAL_ALLOWANCE_MIN_RAW_HOURS = 11; // 假日 rawHours >= 11h 給誤餐費
const HOLIDAY_REST_INTERVAL_HOURS = 4; // 假日每 4h 扣 30min 休息
const HOLIDAY_REST_DEDUCTION_MINUTES = 30;

// 上午半天假固定時段
const MORNING_HALF_LEAVE_RETURN_HOUR = 14;
const MORNING_HALF_LEAVE_RETURN_MIN = 0; // 上午半天假應打上班卡 14:00

// 老闆角色不跑異常偵測
const BOSS_ROLE = 99;

/** 判斷員工是否免打卡（老闆 或 設定為免打卡） */
export function isClockExempt(role?: number, noClockRequired?: boolean): boolean {
  return role === BOSS_ROLE || noClockRequired === true;
}

/** 當日半天假上下文（由 caller 查 leave_requests 後傳入） */
export interface HalfDayLeaveContext {
  hasMorningHalfLeave: boolean; // 上午半天假已核准
  hasAfternoonHalfLeave: boolean; // 下午半天假已核准
}

// ─── Standalone 純計算函數（無需注入，可在任何服務直接 import）─────────

/** effectiveStart = min(clockIn, cap)，cap = startTime + 60min */
export function computeEffectiveStart(clockIn: Date, startTime: string): Date {
  const standardStart = timeOfDayTW(clockIn, startTime);
  const cap = new Date(standardStart.getTime() + FLEX_CAP_MINUTES * 60000);
  if (clockIn <= standardStart) return new Date(standardStart);
  if (clockIn < cap) return new Date(clockIn);
  return new Date(cap);
}

/** 應下班時間：effectiveStart + 9.5h；半天假另有特例 */
export function computeExpectedClockOut(
  clockIn: Date,
  shift: Pick<Shift, 'startTime'>,
  halfDay?: HalfDayLeaveContext,
): Date {
  if (halfDay?.hasAfternoonHalfLeave) return timeOfDayTW(clockIn, '12:30');
  if (halfDay?.hasMorningHalfLeave) return timeOfDayTW(clockIn, '18:00');
  const effectiveStart = computeEffectiveStart(clockIn, shift.startTime ?? '08:30');
  return new Date(effectiveStart.getTime() + WORK_DURATION_HOURS * 3600 * 1000);
}

/** 遲到分鐘數（0 = 未遲到）；上午半天假以 14:00 為基準 */
export function computeLateMinutes(
  clockIn: Date,
  startTime: string,
  halfDay: HalfDayLeaveContext,
): number {
  if (halfDay.hasMorningHalfLeave) {
    const returnTime = timeOfDayTW(
      clockIn,
      `${String(MORNING_HALF_LEAVE_RETURN_HOUR).padStart(2, '0')}:${String(MORNING_HALF_LEAVE_RETURN_MIN).padStart(2, '0')}`,
    );
    return clockIn > returnTime
      ? Math.floor((clockIn.getTime() - returnTime.getTime()) / 60000)
      : 0;
  }
  const standardStart = timeOfDayTW(clockIn, startTime);
  const cap = new Date(standardStart.getTime() + FLEX_CAP_MINUTES * 60000);
  const lateThreshold = new Date(cap.getTime() + FLEX_BUFFER_MINUTES * 60000);
  return clockIn >= lateThreshold ? Math.floor((clockIn.getTime() - cap.getTime()) / 60000) : 0;
}

@Injectable()
export class AnomalyDetectionService {
  private readonly logger = new Logger(AnomalyDetectionService.name);

  constructor(
    @InjectRepository(AnomalyRecord)
    private readonly anomalyRepository: Repository<AnomalyRecord>,
  ) {}

  // ─── 公開計算函數 ─────────────────────────────────────────

  /**
   * 計算實效上班時間 effectiveStart：
   * - clockIn ≤ startTime          → startTime（早到視同標準上班時間）
   * - startTime < clockIn < cap    → clockIn（逐分鐘認列）
   * - clockIn ≥ cap                → cap（緩衝 + 遲到皆視同 cap = startTime + 60min）
   */
  calculateEffectiveStart(clockIn: Date, startTime: string): Date {
    return computeEffectiveStart(clockIn, startTime);
  }

  /**
   * 計算應下班時間 expectedClockOut = effectiveStart + 9.5h
   * 若當日有已核准下午半天假 → 覆寫為 12:30
   * 若當日有已核准上午半天假 → 以 effectiveStart = 14:00 計算（應下班 18:00 之特例由 caller 處理）
   */
  calculateExpectedClockOut(clockIn: Date, shift: Shift, halfDay?: HalfDayLeaveContext): Date {
    return computeExpectedClockOut(clockIn, shift, halfDay);
  }

  /**
   * 計算加班起算點 overtimeStart = ceilToNextHalfHour(expectedClockOut) + 30 分鐘
   */
  calculateOvertimeStart(expectedClockOut: Date): Date {
    const base = this.ceilToNextHalfHour(expectedClockOut);
    return new Date(base.getTime() + DINNER_BREAK_MINUTES * 60000);
  }

  // ─── 即時偵測入口 ─────────────────────────────────────────

  /**
   * 上班打卡後的即時偵測：遲到 + Wi-Fi 異常
   * @param halfDay 當日半天假上下文（caller 須先查 leave_requests 傳入）
   */
  async detectOnClockIn(
    attendance: Attendance,
    shift: Shift | null,
    employeeRole?: number,
    noClockRequired?: boolean,
    halfDay?: HalfDayLeaveContext,
  ): Promise<string[]> {
    if (isClockExempt(employeeRole, noClockRequired)) return [];

    const detected: string[] = [];

    if (!shift || !shift.startTime || attendance.clockIn === null) return detected;

    const clockInTime = attendance.clockIn;

    // 上午半天假：應打卡時段為 14:00
    if (halfDay?.hasMorningHalfLeave) {
      const returnTime = this.timeOfDay(
        clockInTime,
        `${MORNING_HALF_LEAVE_RETURN_HOUR.toString().padStart(2, '0')}:${MORNING_HALF_LEAVE_RETURN_MIN.toString().padStart(2, '0')}`,
      );
      if (clockInTime <= returnTime) return detected; // 14:00 以前皆正常

      const lateMinutes = Math.floor((clockInTime.getTime() - returnTime.getTime()) / 60000);
      const lateUnits = Math.min(
        ANOMALY_UNIT_DAILY_MAX,
        Math.ceil(lateMinutes / ANOMALY_UNIT_MINUTES),
      );
      if (lateUnits > 0) {
        const desc = `上午半天假後遲到 ${lateUnits} 基數（${lateMinutes} 分鐘）（應到：14:00，實到：${this.formatTime(clockInTime)}）`;
        await this.saveAnomaly(
          attendance,
          ANOMALY_TYPE.LATE,
          desc,
          lateUnits >= 2 ? 'critical' : 'warning',
        );
        detected.push(desc);
      }
      return detected;
    }

    // 全天班（標準或含下午半天假） — 遲到判斷
    const standardStart = this.timeOfDay(clockInTime, shift.startTime); // 08:30
    const cap = new Date(standardStart.getTime() + FLEX_CAP_MINUTES * 60000); // 09:30
    const lateThreshold = new Date(cap.getTime() + FLEX_BUFFER_MINUTES * 60000); // 09:36

    if (clockInTime < lateThreshold) return detected; // 09:35:59 之前皆正常

    // 遲到：以 cap (09:30) 為基準計算基數
    const lateMinutes = Math.floor((clockInTime.getTime() - cap.getTime()) / 60000);
    const lateUnits = Math.min(
      ANOMALY_UNIT_DAILY_MAX,
      Math.ceil(lateMinutes / ANOMALY_UNIT_MINUTES),
    );

    if (lateUnits > 0) {
      const desc = `遲到 ${lateUnits} 基數（${lateMinutes} 分鐘）（應到：${this.formatTime(cap)} 前，實到：${this.formatTime(clockInTime)}）`;
      await this.saveAnomaly(
        attendance,
        ANOMALY_TYPE.LATE,
        desc,
        lateUnits >= 2 ? 'critical' : 'warning',
      );
      detected.push(desc);
      this.logger.log(
        `偵測到遲到：員工 ${attendance.employeeId}，${lateMinutes} 分鐘，${lateUnits} 基數`,
      );
    }

    return detected;
  }

  /**
   * 下班打卡後的即時偵測：早退、加班、工時不足 + Wi-Fi 異常
   */
  async detectOnClockOut(
    attendance: Attendance,
    shift: Shift | null,
    employeeRole?: number,
    noClockRequired?: boolean,
    halfDay?: HalfDayLeaveContext,
  ): Promise<string[]> {
    if (isClockExempt(employeeRole, noClockRequired)) return [];

    const detected: string[] = [];

    if (!shift) return detected;

    if (shift.startTime) {
      // 任何有起班時間的班別均套用 9.5h 早退 / 加班規則
      const descs = await this.detectFixedShiftClockOut(attendance, shift, halfDay);
      detected.push(...descs);
    } else if (shift.minHours) {
      // 無起班時間的純彈性班：僅檢查最低工時
      const desc = await this.detectFlexibleShiftClockOut(attendance, shift);
      if (desc) detected.push(desc);
    }

    return detected;
  }

  // ─── 內部實作 ─────────────────────────────────────────────

  private async detectFixedShiftClockOut(
    attendance: Attendance,
    shift: Shift,
    halfDay?: HalfDayLeaveContext,
  ): Promise<string[]> {
    const detected: string[] = [];
    if (!attendance.clockOut || !attendance.clockIn || !shift.startTime) return detected;

    const clockOutTime = attendance.clockOut;
    const clockInTime = attendance.clockIn;

    const expectedClockOut = this.calculateExpectedClockOut(clockInTime, shift, halfDay);

    // 早退偵測
    if (clockOutTime < expectedClockOut) {
      const earlyMinutes = Math.floor(
        (expectedClockOut.getTime() - clockOutTime.getTime()) / 60000,
      );
      const units = Math.min(
        ANOMALY_UNIT_DAILY_MAX,
        Math.ceil(earlyMinutes / ANOMALY_UNIT_MINUTES),
      );

      const desc = `早退 ${units} 基數（${earlyMinutes} 分鐘）（應離：${this.formatTime(expectedClockOut)}，實離：${this.formatTime(clockOutTime)}）`;
      await this.saveAnomaly(
        attendance,
        ANOMALY_TYPE.EARLY_LEAVE,
        desc,
        units >= 2 ? 'critical' : 'warning',
      );
      detected.push(desc);
      this.logger.log(
        `偵測到早退：員工 ${attendance.employeeId}，${earlyMinutes} 分鐘，${units} 基數`,
      );
    }

    // 下午半天假：不判斷加班（下午請假中）
    if (halfDay?.hasAfternoonHalfLeave) return detected;

    // 加班偵測
    const overtimeStart = this.calculateOvertimeStart(expectedClockOut);

    if (clockOutTime > overtimeStart) {
      const overtimeMinutes = (clockOutTime.getTime() - overtimeStart.getTime()) / 60000;
      const overtimeHours = Math.floor(overtimeMinutes / 60); // floor 取整，無上限

      if (overtimeHours >= 1) {
        const mealAllowance =
          overtimeHours >= MEAL_ALLOWANCE_MIN_OVERTIME_HOURS ? MEAL_ALLOWANCE_AMOUNT : 0;
        const desc = `加班 ${overtimeHours} 小時${mealAllowance > 0 ? `，誤餐費 $${mealAllowance}` : ''}（下班：${this.formatTime(clockOutTime)}，加班起算：${this.formatTime(overtimeStart)}）`;
        await this.saveAnomaly(attendance, ANOMALY_TYPE.OVERTIME, desc, 'warning');
        detected.push(desc);
        this.logger.log(`偵測到加班：員工 ${attendance.employeeId}，${overtimeHours} 小時`);
      }
    }

    return detected;
  }

  private async detectFlexibleShiftClockOut(
    attendance: Attendance,
    shift: Shift,
  ): Promise<string | null> {
    if (!shift.minHours || !attendance.clockIn || !attendance.clockOut) return null;

    const workedMs = attendance.clockOut.getTime() - attendance.clockIn.getTime();
    const workedHours = workedMs / (1000 * 60 * 60);

    if (workedHours < shift.minHours) {
      const shortMinutes = Math.round((shift.minHours - workedHours) * 60);
      const desc = `工時不足 ${shortMinutes} 分鐘（最低工時 ${shift.minHours}h，實際 ${workedHours.toFixed(2)}h）`;
      await this.saveAnomaly(attendance, ANOMALY_TYPE.INSUFFICIENT_HOURS, desc, 'warning');
      this.logger.log(`偵測到工時不足：員工 ${attendance.employeeId}，差 ${shortMinutes} 分鐘`);
      return desc;
    }
    return null;
  }

  /**
   * 假日加班計算
   *
   * 規格：
   * - 總時數 = clockOut - clockIn（floor 取整至小時）
   * - 每滿 4h 扣 30min 休息
   * - rawHours >= 11h → 誤餐費 $200
   * - 無上限
   */
  calculateHolidayOvertime(
    clockIn: Date,
    clockOut: Date,
  ): {
    rawHours: number;
    breakDeductions: number;
    actualHours: number;
    mealAllowance: number;
  } {
    const rawMinutes = (clockOut.getTime() - clockIn.getTime()) / 60000;
    const rawHours = Math.floor(rawMinutes / 60);
    const breakDeductions = Math.floor(rawHours / HOLIDAY_REST_INTERVAL_HOURS);
    const actualHours = rawHours - breakDeductions * (HOLIDAY_REST_DEDUCTION_MINUTES / 60);
    const mealAllowance =
      rawHours >= HOLIDAY_MEAL_ALLOWANCE_MIN_RAW_HOURS ? MEAL_ALLOWANCE_AMOUNT : 0;

    return { rawHours, breakDeductions, actualHours, mealAllowance };
  }

  // ─── 工具函數 ─────────────────────────────────────────────

  private async saveAnomaly(
    attendance: Attendance,
    type: AnomalyType,
    description: string,
    severity: AnomalySeverity,
  ): Promise<void> {
    await this.anomalyRepository.save({
      employeeId: attendance.employeeId,
      date: attendance.date,
      anomalyType: type,
      severity,
      description,
      detectedAt: new Date(),
      status: ANOMALY_STATUS.PENDING,
    });
  }

  /**
   * 把 "HH:MM" 套用到指定日期，回傳該日該時刻的 Date
   */
  private timeOfDay(baseDate: Date, hhmm: string): Date {
    return timeOfDayTW(baseDate, hhmm);
  }

  /**
   * 向上取整到下一個整點或半點（:00 或 :30）
   * 18:00 → 18:00；18:01 → 18:30；18:30 → 18:30；18:31 → 19:00
   */
  private ceilToNextHalfHour(date: Date): Date {
    const d = new Date(date);
    const min = d.getMinutes();
    const sec = d.getSeconds();
    const ms = d.getMilliseconds();
    const isExactHalf = sec === 0 && ms === 0 && (min === 0 || min === 30);
    if (isExactHalf) return d;

    if (min < 30) {
      d.setMinutes(30, 0, 0);
    } else {
      d.setHours(d.getHours() + 1, 0, 0, 0);
    }
    return d;
  }

  private formatTime(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}
