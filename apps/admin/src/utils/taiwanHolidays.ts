// @ts-expect-error – lunar-javascript 無 d.ts，型別以 any 處理
import { Lunar } from "lunar-javascript";

export interface CalcHoliday {
  name: string;
  date: string; // YYYY-MM-DD
}

export interface TaiwanHolidaysResult {
  toAdd: CalcHoliday[];
  weekendSkipped: CalcHoliday[];
  warnings: string[];
}

function isWeekend(dateStr: string): boolean {
  const d = new Date(dateStr + "T12:00:00");
  return d.getDay() === 0 || d.getDay() === 6;
}

function lunarToDate(
  lunarYear: number,
  lunarMonth: number,
  lunarDay: number,
): string {
  const s = Lunar.fromYmd(lunarYear, lunarMonth, lunarDay).getSolar();
  return `${s.getYear()}-${String(s.getMonth()).padStart(2, "0")}-${String(s.getDay()).padStart(2, "0")}`;
}

function shiftDate(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

const DOW = ["日", "一", "二", "三", "四", "五", "六"];
function weekdayLabel(dateStr: string): string {
  const dow = new Date(dateStr + "T12:00:00").getDay();
  return `週${DOW[dow]}`;
}

/**
 * 計算指定西元年的臺灣國定假日清單。
 * 遇週末者不列入 toAdd，改放 weekendSkipped 並說明。
 * 清明節因日期不固定，只放入 warnings。
 */
export function calcTaiwanNationalHolidays(year: number): TaiwanHolidaysResult {
  const toAdd: CalcHoliday[] = [];
  const weekendSkipped: CalcHoliday[] = [];
  const warnings: string[] = [
    `清明節（${year} 年通常落在 4/4 或 4/5，需確認後手動新增）`,
  ];

  const classify = (name: string, date: string) => {
    if (isWeekend(date)) weekendSkipped.push({ name, date });
    else toAdd.push({ name, date });
  };

  // 元旦
  classify("元旦", `${year}-01-01`);

  // 春節相關：以農曆 year/1/1 為基準往前推算除夕、小年夜
  const cnyDate = lunarToDate(year, 1, 1);
  classify("小年夜", shiftDate(cnyDate, -2));
  classify("農曆除夕", shiftDate(cnyDate, -1));
  classify("春節（初一）", cnyDate);
  classify("春節（初二）", lunarToDate(year, 1, 2));
  classify("春節（初三）", lunarToDate(year, 1, 3));

  // 228 和平紀念日
  classify("228和平紀念日", `${year}-02-28`);

  // 兒童節
  classify("兒童節", `${year}-04-04`);

  // 勞動節
  classify("勞動節", `${year}-05-01`);

  // 端午節
  classify("端午節", lunarToDate(year, 5, 5));

  // 孔子誕辰紀念日（教師節）
  classify("孔子誕辰紀念日（教師節）", `${year}-09-28`);

  // 臺灣光復暨金門古寧頭大捷紀念日
  classify("臺灣光復暨金門古寧頭大捷紀念日", `${year}-10-25`);

  // 中秋節
  classify("中秋節", lunarToDate(year, 8, 15));

  // 國慶日
  classify("國慶日", `${year}-10-10`);

  // 行憲紀念日
  classify("行憲紀念日", `${year}-12-25`);

  // 把 weekendSkipped 的日期與星期幾加入 warnings
  if (weekendSkipped.length > 0) {
    weekendSkipped.forEach(({ name, date }) => {
      warnings.push(
        `${name}（${date} ${weekdayLabel(date)}）遇週末，未列入，請另行設定補假或補班日。`,
      );
    });
  }

  return { toAdd, weekendSkipped, warnings };
}
