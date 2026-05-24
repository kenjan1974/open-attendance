import { Repository } from 'typeorm';
import { AnomalyDetectionService } from './anomaly-detection.service';
import { AttendanceQueryService } from './attendance-query.service';
import { Attendance } from './entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { MakeupRequest } from '../makeup/entities/makeup-request.entity';
import { Shift } from '../shifts/entities/shift.entity';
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

describe('AttendanceQueryService', () => {
  let attendanceRepo: MockRepo<Attendance>;
  let employeeRepo: MockRepo<Employee>;
  let leaveRequestRepo: MockRepo<LeaveRequest>;
  let overtimeRequestRepo: MockRepo<OvertimeRequest>;
  let makeupRequestRepo: MockRepo<MakeupRequest>;
  let shiftRepo: MockRepo<Shift>;
  let workCalendar: {
    isNonWorkDay: jest.Mock;
    loadHolidayMaps: jest.Mock;
    isNonWorkDayWith: jest.Mock;
  };
  let service: AttendanceQueryService;

  const employeeId = 'emp-001';
  const officialLeaveTypeId = 'official-leave';
  const menstrualLeaveTypeId = 'menstrual-leave';
  const defaultShift = {
    id: 'shift-001',
    name: '標準全天班（08:30-18:00）',
    shiftType: 'fixed',
    startTime: '08:30:00',
    endTime: '18:00:00',
    flexMinutes: 66,
    minHours: null,
    isDefault: true,
  } as Shift;

  beforeEach(() => {
    attendanceRepo = createMockRepo<Attendance>();
    employeeRepo = createMockRepo<Employee>();
    leaveRequestRepo = createMockRepo<LeaveRequest>();
    overtimeRequestRepo = createMockRepo<OvertimeRequest>();
    makeupRequestRepo = createMockRepo<MakeupRequest>();
    shiftRepo = createMockRepo<Shift>();
    workCalendar = {
      isNonWorkDay: jest.fn().mockResolvedValue(false),
      loadHolidayMaps: jest.fn().mockResolvedValue({ holidaySet: new Set(), makeupSet: new Set() }),
      isNonWorkDayWith: jest.fn().mockReturnValue(false),
    };
    employeeRepo.findOne.mockResolvedValue({ id: employeeId, shift: defaultShift });
    shiftRepo.findOne.mockResolvedValue(defaultShift);
    overtimeRequestRepo.find.mockResolvedValue([]);
    makeupRequestRepo.find.mockResolvedValue([]);

    service = new AttendanceQueryService(
      attendanceRepo as unknown as Repository<Attendance>,
      employeeRepo as unknown as Repository<Employee>,
      leaveRequestRepo as unknown as Repository<LeaveRequest>,
      overtimeRequestRepo as unknown as Repository<OvertimeRequest>,
      makeupRequestRepo as unknown as Repository<MakeupRequest>,
      shiftRepo as unknown as Repository<Shift>,
      new AnomalyDetectionService({} as never),
      workCalendar as unknown as WorkCalendarService,
    );
  });

  it('月資料會把 13:00:00-18:00:00 的既有下午半天假視為正常，不顯示早退', async () => {
    attendanceRepo.find.mockResolvedValue([
      {
        date: '2026-03-11',
        employeeId,
        clockIn: new Date('2026-03-11T00:20:00Z'), // 台灣 08:20
        clockOut: new Date('2026-03-11T05:05:00Z'), // 台灣 13:05
        clockInMethod: 'wifi',
        clockOutMethod: 'wifi',
        status: 'normal',
        isRemote: false,
        photoUrl: null,
        clockOutPhotoUrl: null,
        overtimeHours: 0,
      },
    ]);
    leaveRequestRepo.find.mockResolvedValue([
      {
        id: 'leave-0311',
        employeeId,
        leaveTypeId: officialLeaveTypeId,
        leaveType: { id: officialLeaveTypeId, name: '公假' },
        startDate: '2026-03-11',
        endDate: '2026-03-11',
        unit: 'half_day',
        hours: 4,
        startTime: '13:00:00',
        endTime: '18:00:00',
        overallStatus: 'approved',
      },
    ]);

    const monthly = await service.getMonthly(employeeId, 2026, 3);

    expect(monthly.records).toHaveLength(1);
    expect(monthly.records[0]).toMatchObject({
      date: '2026-03-11',
      status: 'normal',
      earlyLeaveMinutes: null,
    });
    expect(monthly.summary.earlyLeaveTimes).toBe(0);
  });

  it('月資料會用內容 key 去除不同 ID 但內容相同的假單', async () => {
    attendanceRepo.find.mockResolvedValue([]);
    leaveRequestRepo.find.mockResolvedValue([
      {
        id: 'leave-0319-a',
        employeeId,
        leaveTypeId: menstrualLeaveTypeId,
        leaveType: { id: menstrualLeaveTypeId, name: '生理假' },
        startDate: '2026-03-19',
        endDate: '2026-03-19',
        unit: 'day',
        hours: 8,
        startTime: null,
        endTime: null,
        overallStatus: 'approved',
      },
      {
        id: 'leave-0319-b',
        employeeId,
        leaveTypeId: menstrualLeaveTypeId,
        leaveType: { id: menstrualLeaveTypeId, name: '生理假' },
        startDate: '2026-03-19',
        endDate: '2026-03-19',
        unit: 'day',
        hours: 8,
        startTime: null,
        endTime: null,
        overallStatus: 'approved',
      },
    ]);

    const monthly = await service.getMonthly(employeeId, 2026, 3);

    expect(monthly.allLeaves).toHaveLength(1);
    expect(monthly.allLeaves[0]).toMatchObject({
      id: 'leave-0319-a',
      leaveTypeName: '生理假',
      startDate: '2026-03-19',
      endDate: '2026-03-19',
    });
    expect(monthly.summary.leaveHours).toBe(8);
  });
});
