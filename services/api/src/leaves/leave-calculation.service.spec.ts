import { BadRequestException } from '@nestjs/common';
import { WorkCalendarService } from '../calendar/work-calendar.service';
import { LeaveCalculationService } from './leave-calculation.service';
import { LeaveType } from './entities/leave-type.entity';

function makeLeaveType(overrides: Partial<LeaveType> = {}): LeaveType {
  return {
    id: 'leave-type-001',
    code: 'annual_leave',
    name: '特休',
    maxDays: null,
    minUnit: 'day',
    minUnitValue: 1,
    payType: 'full',
    isBackendGranted: false,
    isContinuous: false,
    needsApproval: true,
    requiresAttachment: false,
    isPaid: true,
    isActive: true,
    approvalLevel: 1,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as LeaveType;
}

function createWorkCalendarMock() {
  return {
    loadHolidayMapsForYears: jest
      .fn()
      .mockResolvedValue({ holidaySet: new Set<string>(), makeupSet: new Set<string>() }),
    isNonWorkDayWith: jest.fn(
      (dateStr: string) => dateStr === '2026-05-09' || dateStr === '2026-05-10',
    ),
    countWorkDaysInRangeWith: jest.fn((startDate: string, endDate: string) => {
      const start = new Date(`${startDate}T00:00:00`);
      const end = new Date(`${endDate}T00:00:00`);
      const current = new Date(start);
      let count = 0;

      while (current <= end) {
        const day = current.getDay();
        const isWeekend = day === 0 || day === 6;
        const dateStr = current.toISOString().split('T')[0];
        if (!isWeekend && dateStr !== '2026-05-01') count += 1;
        current.setDate(current.getDate() + 1);
      }

      return count;
    }),
  };
}

describe('LeaveCalculationService', () => {
  let service: LeaveCalculationService;

  beforeEach(() => {
    service = new LeaveCalculationService(
      createWorkCalendarMock() as unknown as WorkCalendarService,
    );
  });

  it('多日整天假只計工作日', async () => {
    const result = await service.calculate(makeLeaveType(), {
      startDate: '2026-05-08',
      endDate: '2026-05-11',
      unit: 'day',
    });

    expect(result.endDate).toBe('2026-05-11');
    expect(result.workDays).toBe(2);
    expect(result.hours).toBe(16);
    expect(result.chargeDays).toBe(2);
  });

  it('產假會自動帶出固定結束日', async () => {
    const result = await service.calculate(
      makeLeaveType({ code: 'maternity_leave', name: '產假', isContinuous: true }),
      {
        startDate: '2026-05-04',
        unit: 'day',
      },
    );

    expect(result.startDate).toBe('2026-05-04');
    expect(result.endDate).toBe('2026-06-28');
    expect(result.calendarDays).toBe(56);
    expect(result.hours).toBe(448);
    expect(result.autoFilledEndDate).toBe(true);
  });

  it('流產假未提供子類型時會擋下', async () => {
    await expect(
      service.calculate(
        makeLeaveType({ code: 'miscarriage_leave', name: '流產假', isContinuous: true }),
        {
          startDate: '2026-05-04',
          unit: 'day',
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('非工作日不可作為一般請假起始日', async () => {
    await expect(
      service.calculate(makeLeaveType(), {
        startDate: '2026-05-09',
        endDate: '2026-05-11',
        unit: 'day',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
