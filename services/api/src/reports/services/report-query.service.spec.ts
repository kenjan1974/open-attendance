import { Repository } from 'typeorm';
import { Attendance } from '../../attendance/entities/attendance.entity';
import { WorkCalendarService } from '../../calendar/work-calendar.service';
import { Department } from '../../departments/entities/department.entity';
import { Employee } from '../../employees/entities/employee.entity';
import { Shift } from '../../shifts/entities/shift.entity';
import { LeaveBalance } from '../../leaves/entities/leave-balance.entity';
import { LeaveRequest } from '../../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../../overtime/entities/overtime-request.entity';
import { ReportQueryService } from './report-query.service';

type MockRepo<T> = {
  readonly entity?: T;
  find: jest.Mock;
  findOne: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    find: jest.fn(),
    findOne: jest.fn(),
  };
}

describe('ReportQueryService', () => {
  let attendanceRepo: MockRepo<Attendance>;
  let employeeRepo: MockRepo<Employee>;
  let leaveRequestRepo: MockRepo<LeaveRequest>;
  let overtimeRequestRepo: MockRepo<OvertimeRequest>;
  let service: ReportQueryService;

  beforeEach(() => {
    attendanceRepo = createMockRepo<Attendance>();
    employeeRepo = createMockRepo<Employee>();
    leaveRequestRepo = createMockRepo<LeaveRequest>();
    overtimeRequestRepo = createMockRepo<OvertimeRequest>();

    employeeRepo.find.mockResolvedValue([]);
    attendanceRepo.find.mockResolvedValue([]);
    leaveRequestRepo.find.mockResolvedValue([]);
    overtimeRequestRepo.find.mockResolvedValue([]);

    const shiftRepo = createMockRepo<Shift>();
    shiftRepo.findOne.mockResolvedValue(null);

    const workCalendar = {
      loadHolidayMaps: jest.fn().mockResolvedValue({ holidaySet: new Set(), makeupSet: new Set() }),
      loadHolidayMapsForYears: jest
        .fn()
        .mockResolvedValue({ holidaySet: new Set(), makeupSet: new Set() }),
      countWorkDaysInRangeWith: jest.fn().mockReturnValue(22),
      isNonWorkDayWith: jest.fn().mockReturnValue(false),
      classifyDate: jest.fn().mockReturnValue('weekday'),
    } as unknown as WorkCalendarService;

    service = new ReportQueryService(
      attendanceRepo as unknown as Repository<Attendance>,
      employeeRepo as unknown as Repository<Employee>,
      shiftRepo as unknown as Repository<Shift>,
      leaveRequestRepo as unknown as Repository<LeaveRequest>,
      overtimeRequestRepo as unknown as Repository<OvertimeRequest>,
      createMockRepo<LeaveBalance>() as unknown as Repository<LeaveBalance>,
      createMockRepo<Department>() as unknown as Repository<Department>,
      workCalendar,
    );
  });

  it('月報會將假單日期 overlap 條件推進 SQL 查詢', async () => {
    await service.getMonthlyReport({ year: 2026, month: 4 });

    expect(leaveRequestRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          overallStatus: 'approved',
          startDate: expect.objectContaining({ _type: 'lessThanOrEqual' }),
          endDate: expect.objectContaining({ _type: 'moreThanOrEqual' }),
        }),
        relations: ['leaveType'],
      }),
    );
  });

  it('月報會將只有下班外勤照片的紀錄算入外勤天數', async () => {
    employeeRepo.find.mockResolvedValue([
      {
        id: 'emp-1',
        empNo: 'EMP001',
        name: '測試員工',
        status: 'active',
        role: 1,
        noClockRequired: false,
        department: null,
        shift: null,
      },
    ]);
    attendanceRepo.find.mockResolvedValue([
      {
        employeeId: 'emp-1',
        date: '2026-04-10',
        clockIn: new Date(2026, 3, 10, 8, 30),
        clockOut: new Date(2026, 3, 10, 18, 0),
        isRemote: false,
        photoUrl: null,
        clockOutPhotoUrl: 'https://storage.example/remote-out.jpg',
      },
    ]);

    const report = await service.getMonthlyReport({ year: 2026, month: 4 });

    expect(report.records[0]?.remoteDays).toBe(1);
  });

  it('自訂區間報表會將外勤上班照片的紀錄算入外勤天數', async () => {
    employeeRepo.find.mockResolvedValue([
      {
        id: 'emp-1',
        empNo: 'EMP001',
        name: '測試員工',
        status: 'active',
        role: 1,
        noClockRequired: false,
        department: null,
        shift: null,
      },
    ]);
    attendanceRepo.find.mockResolvedValue([
      {
        employeeId: 'emp-1',
        date: '2026-04-10',
        clockIn: new Date(2026, 3, 10, 8, 30),
        clockOut: new Date(2026, 3, 10, 18, 0),
        isRemote: false,
        photoUrl: 'https://storage.example/remote-in.jpg',
        clockOutPhotoUrl: null,
      },
    ]);

    const report = await service.getCustomRangeReport({
      startDate: '2026-04-01',
      endDate: '2026-04-30',
    });

    expect(report.records[0]?.remoteDays).toBe(1);
  });

  it('每日總覽只查覆蓋當日的已核准假單', async () => {
    await service.getDailyOverview({ date: '2026-04-27' });

    expect(leaveRequestRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          overallStatus: 'approved',
          startDate: expect.objectContaining({ _value: '2026-04-27' }),
          endDate: expect.objectContaining({ _value: '2026-04-27' }),
        }),
        relations: ['leaveType'],
      }),
    );
  });

  it('報表查詢會去除內容重複的已核准假單', async () => {
    leaveRequestRepo.find.mockResolvedValue([
      {
        id: 'leave-1',
        employeeId: 'emp-1',
        leaveTypeId: 'type-1',
        startDate: '2026-03-11',
        endDate: '2026-03-11',
        unit: 'half_day',
        startTime: '14:00:00',
        endTime: '18:00:00',
        hours: 4,
      },
      {
        id: 'leave-2',
        employeeId: 'emp-1',
        leaveTypeId: 'type-1',
        startDate: '2026-03-11',
        endDate: '2026-03-11',
        unit: 'half_day',
        startTime: '14:00',
        endTime: '18:00',
        hours: 4,
      },
    ]);

    const result = await service.findApprovedLeavesOverlapping('2026-03-01', '2026-03-31');

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('leave-1');
  });
});
