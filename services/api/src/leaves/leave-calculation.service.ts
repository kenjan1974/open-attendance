import { BadRequestException, Injectable } from '@nestjs/common';
import { WorkCalendarService } from '../calendar/work-calendar.service';
import { LeaveType } from './entities/leave-type.entity';
import {
  FIXED_CONTINUOUS_LEAVE_DAYS,
  LEAVE_UNIT_ORDER,
  MISCARRIAGE_SUBTYPE_DAYS,
  type LeaveUnit,
  type MiscarriageSubtype,
} from './leave-request.types';

export interface LeaveCalculationInput {
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  unit: LeaveUnit;
  miscarriageSubtype?: MiscarriageSubtype;
}

export interface LeaveCalculationResult {
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  unit: LeaveUnit;
  hours: number;
  chargeDays: number;
  workDays: number;
  calendarDays: number;
  autoFilledEndDate: boolean;
  leaveDaysForApproval: number;
  isContinuous: boolean;
}

@Injectable()
export class LeaveCalculationService {
  constructor(private readonly workCalendar: WorkCalendarService) {}

  async calculate(
    leaveType: LeaveType,
    input: LeaveCalculationInput,
  ): Promise<LeaveCalculationResult> {
    this.assertUnitAllowed(leaveType, input.unit);

    if (input.miscarriageSubtype && leaveType.code !== 'miscarriage_leave') {
      throw new BadRequestException('只有流產假可指定子類型');
    }

    const fixedDurationDays = this.getFixedDurationDays(leaveType.code, input.miscarriageSubtype);
    if (fixedDurationDays !== null) {
      return this.calculateFixedContinuousLeave(leaveType, input, fixedDurationDays);
    }

    return this.calculateFlexibleLeave(leaveType, input);
  }

  private async calculateFixedContinuousLeave(
    leaveType: LeaveType,
    input: LeaveCalculationInput,
    durationDays: number,
  ): Promise<LeaveCalculationResult> {
    if (input.unit !== 'day') {
      throw new BadRequestException('固定天數假別僅可使用整天申請');
    }

    const start = this.parseDate(input.startDate);
    const end = this.addDays(start, durationDays - 1);
    const endDate = this.formatDate(end);
    this.assertSameYear(input.startDate, endDate);

    const maps = await this.workCalendar.loadHolidayMapsForYears([start.getFullYear()]);
    if (this.workCalendar.isNonWorkDayWith(input.startDate, maps)) {
      throw new BadRequestException('連續固定天數假別的起始日必須為工作日');
    }

    const workDays = this.workCalendar.countWorkDaysInRangeWith(input.startDate, endDate, maps);
    const calendarDays = durationDays;
    const hours = calendarDays * 8;

    return {
      startDate: input.startDate,
      endDate,
      startTime: null,
      endTime: null,
      unit: input.unit,
      hours,
      chargeDays: calendarDays,
      workDays,
      calendarDays,
      autoFilledEndDate: true,
      leaveDaysForApproval: calendarDays,
      isContinuous: leaveType.isContinuous || durationDays > 1,
    };
  }

  private async calculateFlexibleLeave(
    leaveType: LeaveType,
    input: LeaveCalculationInput,
  ): Promise<LeaveCalculationResult> {
    const endDate = input.endDate ?? input.startDate;
    this.assertSameYear(input.startDate, endDate);
    this.assertDateOrder(input.startDate, endDate);

    const startYear = this.parseDate(input.startDate).getFullYear();
    const maps = await this.workCalendar.loadHolidayMapsForYears([startYear]);

    if (this.workCalendar.isNonWorkDayWith(input.startDate, maps)) {
      throw new BadRequestException('請假起始日必須為工作日');
    }
    if (this.workCalendar.isNonWorkDayWith(endDate, maps)) {
      throw new BadRequestException('請假結束日必須為工作日');
    }

    const workDays = this.workCalendar.countWorkDaysInRangeWith(input.startDate, endDate, maps);
    const calendarDays = this.diffDaysInclusive(input.startDate, endDate);

    switch (input.unit) {
      case 'day':
        return {
          startDate: input.startDate,
          endDate,
          startTime: null,
          endTime: null,
          unit: input.unit,
          hours: workDays * 8,
          chargeDays: workDays,
          workDays,
          calendarDays,
          autoFilledEndDate: false,
          leaveDaysForApproval: workDays,
          isContinuous: leaveType.isContinuous,
        };
      case 'half_day': {
        const { startTime, endTime } = this.assertHalfDayWindow(input.startTime, input.endTime);
        return {
          startDate: input.startDate,
          endDate,
          startTime,
          endTime,
          unit: input.unit,
          hours: workDays * 4,
          chargeDays: workDays * 0.5,
          workDays,
          calendarDays,
          autoFilledEndDate: false,
          leaveDaysForApproval: workDays * 0.5,
          isContinuous: leaveType.isContinuous,
        };
      }
      case 'hour': {
        if (endDate !== input.startDate) {
          throw new BadRequestException('小時假必須於同一天內申請');
        }
        const hours = this.calculateHourlyLeaveHours(leaveType, input.startTime, input.endTime);
        const chargeDays = hours / 8;
        return {
          startDate: input.startDate,
          endDate,
          startTime: input.startTime!,
          endTime: input.endTime!,
          unit: input.unit,
          hours,
          chargeDays,
          workDays,
          calendarDays,
          autoFilledEndDate: false,
          leaveDaysForApproval: chargeDays,
          isContinuous: leaveType.isContinuous,
        };
      }
    }
  }

  private calculateHourlyLeaveHours(
    leaveType: LeaveType,
    startTime?: string,
    endTime?: string,
  ): number {
    if (!startTime || !endTime) {
      throw new BadRequestException('小時假需提供起始與結束時間');
    }

    const startMinutes = this.parseTimeToMinutes(startTime);
    const endMinutes = this.parseTimeToMinutes(endTime);
    if (endMinutes <= startMinutes) {
      throw new BadRequestException('結束時間必須晚於起始時間');
    }

    const hours = this.roundToOneDecimal((endMinutes - startMinutes) / 60);
    if (hours <= 0) {
      throw new BadRequestException('請假時數必須大於 0');
    }

    const minUnitValue = Number(leaveType.minUnitValue ?? 0);
    if (minUnitValue > 0 && hours < minUnitValue) {
      throw new BadRequestException(`此假別最小請假時數為 ${minUnitValue} 小時`);
    }

    if (minUnitValue > 0) {
      const unitSteps = hours / minUnitValue;
      if (Math.abs(unitSteps - Math.round(unitSteps)) > 1e-6) {
        throw new BadRequestException(`請假時數需為 ${minUnitValue} 小時的整數倍`);
      }
    }

    return hours;
  }

  private assertHalfDayWindow(startTime?: string, endTime?: string) {
    if (!startTime || !endTime) {
      throw new BadRequestException('半天假需指定上午或下午時段');
    }

    const isMorning = startTime === '08:30' && endTime === '14:00';
    const isAfternoon = startTime === '14:00' && endTime === '18:00';
    if (!isMorning && !isAfternoon) {
      throw new BadRequestException('半天假時段僅可為 08:30~14:00 或 14:00~18:00');
    }

    return { startTime, endTime };
  }

  private getFixedDurationDays(
    leaveTypeCode: string | null,
    miscarriageSubtype?: MiscarriageSubtype,
  ): number | null {
    if (!leaveTypeCode) return null;
    if (leaveTypeCode === 'miscarriage_leave') {
      if (!miscarriageSubtype) {
        throw new BadRequestException('流產假必須選擇子類型');
      }
      return MISCARRIAGE_SUBTYPE_DAYS[miscarriageSubtype];
    }

    return FIXED_CONTINUOUS_LEAVE_DAYS[leaveTypeCode] ?? null;
  }

  private assertUnitAllowed(leaveType: LeaveType, unit: LeaveUnit) {
    if (LEAVE_UNIT_ORDER[unit] < LEAVE_UNIT_ORDER[leaveType.minUnit]) {
      throw new BadRequestException(`此假別最小請假單位為 ${leaveType.minUnit}`);
    }
  }

  private assertSameYear(startDate: string, endDate: string) {
    if (startDate.slice(0, 4) !== endDate.slice(0, 4)) {
      throw new BadRequestException(
        `請假日期不可跨年度（${startDate} ~ ${endDate}），請拆成兩張申請單`,
      );
    }
  }

  private assertDateOrder(startDate: string, endDate: string) {
    if (this.parseDate(startDate) > this.parseDate(endDate)) {
      throw new BadRequestException('結束日期不可早於起始日期');
    }
  }

  private diffDaysInclusive(startDate: string, endDate: string): number {
    const start = this.parseDate(startDate);
    const end = this.parseDate(endDate);
    return Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }

  private parseDate(dateStr: string): Date {
    return new Date(`${dateStr}T00:00:00`);
  }

  private addDays(date: Date, days: number): Date {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private parseTimeToMinutes(time: string): number {
    const match = /^(\d{2}):(\d{2})$/.exec(time);
    if (!match) {
      throw new BadRequestException('時間格式錯誤，需為 HH:mm');
    }

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) {
      throw new BadRequestException('時間格式錯誤，需為 HH:mm');
    }

    return hours * 60 + minutes;
  }

  private roundToOneDecimal(value: number): number {
    return Math.round(value * 10) / 10;
  }
}
