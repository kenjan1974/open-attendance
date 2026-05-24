import { WorkCalendarService, HolidayMaps } from './work-calendar.service';

function makeMaps(holidays: string[], makeups: string[]): HolidayMaps {
  return {
    holidaySet: new Set(holidays),
    makeupSet: new Set(makeups),
  };
}

describe('WorkCalendarService', () => {
  let svc: WorkCalendarService;

  beforeEach(() => {
    svc = new WorkCalendarService(null as never);
  });

  describe('isNonWorkDayWith', () => {
    it('週六、週日為非工作日', () => {
      const maps = makeMaps([], []);
      // 2026-04-25 為週六、04-26 為週日
      expect(svc.isNonWorkDayWith('2026-04-25', maps)).toBe(true);
      expect(svc.isNonWorkDayWith('2026-04-26', maps)).toBe(true);
    });

    it('平日無假日為工作日', () => {
      const maps = makeMaps([], []);
      // 2026-04-27 為週一
      expect(svc.isNonWorkDayWith('2026-04-27', maps)).toBe(false);
    });

    it('國定假日為非工作日', () => {
      const maps = makeMaps(['2026-04-27'], []);
      expect(svc.isNonWorkDayWith('2026-04-27', maps)).toBe(true);
    });

    it('補班日覆蓋週末，視為工作日', () => {
      const maps = makeMaps([], ['2026-04-25']);
      expect(svc.isNonWorkDayWith('2026-04-25', maps)).toBe(false);
    });
  });

  describe('classifyDate', () => {
    it('平日無假日歸為 weekday', () => {
      expect(svc.classifyDate('2026-04-27', makeMaps([], []))).toBe('weekday');
    });

    it('週末無假日歸為 weekend', () => {
      expect(svc.classifyDate('2026-04-25', makeMaps([], []))).toBe('weekend');
    });

    it('國定假日歸為 holiday', () => {
      expect(svc.classifyDate('2026-04-27', makeMaps(['2026-04-27'], []))).toBe('holiday');
    });

    it('補班日歸為 weekday（即使原本是週末）', () => {
      expect(svc.classifyDate('2026-04-25', makeMaps([], ['2026-04-25']))).toBe('weekday');
    });
  });

  describe('countWorkDaysInRangeWith', () => {
    it('一週 7 天扣除週末為 5 天', () => {
      // 2026-04-20 (Mon) ~ 2026-04-26 (Sun)
      const result = svc.countWorkDaysInRangeWith('2026-04-20', '2026-04-26', makeMaps([], []));
      expect(result).toBe(5);
    });

    it('一週內有 1 天國定假日扣為 4 天', () => {
      const result = svc.countWorkDaysInRangeWith(
        '2026-04-20',
        '2026-04-26',
        makeMaps(['2026-04-22'], []),
      );
      expect(result).toBe(4);
    });

    it('週末有補班日加為 6 天', () => {
      const result = svc.countWorkDaysInRangeWith(
        '2026-04-20',
        '2026-04-26',
        makeMaps([], ['2026-04-25']),
      );
      expect(result).toBe(6);
    });
  });
});
