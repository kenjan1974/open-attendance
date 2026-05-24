import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Holiday } from '../holidays/entities/holiday.entity';

/**
 * 預載的假日資料集，提供同步判斷使用，避免每次都打 DB。
 */
export interface HolidayMaps {
  /** 國定假日 / 公司假日 (date string YYYY-MM-DD) */
  holidaySet: Set<string>;
  /** 補班日（覆蓋週末，視為工作日） */
  makeupSet: Set<string>;
}

export type DateClassification = 'weekday' | 'weekend' | 'holiday';

@Injectable()
export class WorkCalendarService {
  constructor(
    @InjectRepository(Holiday)
    private readonly holidayRepo: Repository<Holiday>,
  ) {}

  /**
   * 載入指定年份的假日 + 補班日 Sets。
   * 多年份請改用 loadHolidayMapsForYears 以減少 DB 查詢次數。
   */
  async loadHolidayMaps(year: number): Promise<HolidayMaps> {
    return this.loadHolidayMapsForYears([year]);
  }

  /**
   * 載入跨年份的假日 + 補班日 Sets（一次查詢）。
   */
  async loadHolidayMapsForYears(years: number[]): Promise<HolidayMaps> {
    if (years.length === 0) {
      return { holidaySet: new Set(), makeupSet: new Set() };
    }

    const rows = await this.holidayRepo
      .createQueryBuilder('h')
      .where('h.year IN (:...years)', { years })
      .andWhere('h.type IN (:...types)', {
        types: ['national_holiday', 'company_holiday', 'makeup_workday'],
      })
      .getMany();

    const holidaySet = new Set<string>();
    const makeupSet = new Set<string>();
    for (const row of rows) {
      if (row.type === 'makeup_workday') makeupSet.add(row.date);
      else holidaySet.add(row.date);
    }
    return { holidaySet, makeupSet };
  }

  /**
   * 即時判斷單一日期是否為非工作日（會打 DB）。
   * 需要批次處理時，請改用 loadHolidayMaps + isNonWorkDayWith。
   */
  async isNonWorkDay(dateStr: string): Promise<boolean> {
    const year = new Date(dateStr).getFullYear();
    const maps = await this.loadHolidayMaps(year);
    return this.isNonWorkDayWith(dateStr, maps);
  }

  /**
   * 用預載 maps 同步判斷是否為非工作日（補班日視為工作日）。
   */
  isNonWorkDayWith(dateStr: string, maps: HolidayMaps): boolean {
    if (maps.makeupSet.has(dateStr)) return false;
    const d = new Date(dateStr + 'T00:00:00');
    if (d.getDay() === 0 || d.getDay() === 6) return true;
    return maps.holidaySet.has(dateStr);
  }

  /**
   * 用預載 maps 分類日期屬性（補班日視為平日）。
   */
  classifyDate(dateStr: string, maps: HolidayMaps): DateClassification {
    const d = new Date(dateStr + 'T00:00:00');
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    if (maps.makeupSet.has(dateStr) || (!isWeekend && !maps.holidaySet.has(dateStr))) {
      return 'weekday';
    }
    if (maps.holidaySet.has(dateStr)) return 'holiday';
    return 'weekend';
  }

  /**
   * 計算指定月份的工作天數（會自動載入該年假日資料）。
   */
  async countWorkDaysInMonth(year: number, month: number): Promise<number> {
    const maps = await this.loadHolidayMaps(year);
    const lastDay = new Date(year, month, 0).getDate();
    const pad = (n: number) => String(n).padStart(2, '0');
    const startDate = `${year}-${pad(month)}-01`;
    const endDate = `${year}-${pad(month)}-${pad(lastDay)}`;
    return this.countWorkDaysInRangeWith(startDate, endDate, maps);
  }

  /**
   * 計算任意日期區間的工作天數（會自動載入跨年假日資料）。
   */
  async countWorkDaysInRange(startDate: string, endDate: string): Promise<number> {
    const startYear = new Date(startDate).getFullYear();
    const endYear = new Date(endDate).getFullYear();
    const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
    const maps = await this.loadHolidayMapsForYears(years);
    return this.countWorkDaysInRangeWith(startDate, endDate, maps);
  }

  /**
   * 用預載 maps 計算工作天數（無 DB 查詢）。
   */
  countWorkDaysInRangeWith(startDate: string, endDate: string, maps: HolidayMaps): number {
    let count = 0;
    const current = new Date(startDate);
    const end = new Date(endDate);

    while (current <= end) {
      const dateStr = current.toISOString().split('T')[0];
      if (!this.isNonWorkDayWith(dateStr, maps)) {
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    return count;
  }
}
