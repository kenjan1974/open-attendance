import { Repository } from 'typeorm';
import { AttendanceSettlementService } from './attendance-settlement.service';
import { Attendance } from './entities/attendance.entity';
import { ATTENDANCE_STATUS } from './attendance.constants';
import { WorkCalendarService } from '../calendar/work-calendar.service';

type MockRepo<T> = {
  readonly entity?: T;
  find: jest.Mock;
  findOne: jest.Mock;
  save: jest.Mock;
  create: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
  };
}

describe('AttendanceSettlementService', () => {
  let attendanceRepo: MockRepo<Attendance>;
  let workCalendar: { isNonWorkDay: jest.Mock };
  let service: AttendanceSettlementService;

  const employeeId = 'emp-001';

  beforeEach(() => {
    attendanceRepo = createMockRepo<Attendance>();
    workCalendar = {
      isNonWorkDay: jest.fn().mockResolvedValue(false),
    };

    service = new AttendanceSettlementService(
      attendanceRepo as unknown as Repository<Attendance>,
      workCalendar as unknown as WorkCalendarService,
    );
  });

  it('每日結算會將工作日未打下班卡標記為 missing_clock_out', async () => {
    const missingClockOut = {
      id: 'attendance-001',
      employeeId,
      date: '2026-04-27',
      clockIn: new Date(2026, 3, 27, 8, 30),
      clockOut: null,
      status: ATTENDANCE_STATUS.NORMAL,
      remark: null,
    } as Attendance;

    workCalendar.isNonWorkDay.mockResolvedValue(false);
    attendanceRepo.find.mockResolvedValue([missingClockOut]);
    attendanceRepo.save.mockImplementation(async (attendance) => attendance);

    const result = await service.processEndOfDay('2026-04-27');

    expect(result).toEqual({ processed: 1 });
    expect(attendanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ATTENDANCE_STATUS.MISSING_CLOCK_OUT,
        remark: '系統偵測：未打下班卡',
      }),
    );
  });

  it('假日未打下班卡不會標記為異常', async () => {
    const missingClockOut = {
      id: 'attendance-002',
      employeeId,
      date: '2026-04-26',
      clockIn: new Date(2026, 3, 26, 9, 0),
      clockOut: null,
      status: ATTENDANCE_STATUS.NORMAL,
      remark: null,
    } as Attendance;

    workCalendar.isNonWorkDay.mockResolvedValue(true);
    attendanceRepo.find.mockResolvedValue([missingClockOut]);
    attendanceRepo.save.mockImplementation(async (attendance) => attendance);

    const result = await service.processEndOfDay('2026-04-26');

    expect(result).toEqual({ processed: 1 });
    expect(attendanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ATTENDANCE_STATUS.NORMAL,
      }),
    );
  });
});
