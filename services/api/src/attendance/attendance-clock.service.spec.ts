import { createHmac } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { HttpStatus } from '@nestjs/common';
import { Repository } from 'typeorm';
import { BusinessException } from '../common/exceptions/business.exception';
import { Department } from '../departments/entities/department.entity';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Shift } from '../shifts/entities/shift.entity';
import { WorkCalendarService } from '../calendar/work-calendar.service';
import { AnomalyDetectionService } from './anomaly-detection.service';
import { AttendanceClockService } from './attendance-clock.service';
import { AttendanceLocationService } from './attendance-location.service';
import { Attendance } from './entities/attendance.entity';

type MockRepo<T extends object> = Partial<Record<keyof Repository<T>, jest.Mock>>;

function repo<T extends object>(): MockRepo<T> {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((value: Partial<T>) => value),
    save: jest.fn(async (value: T) => ({ id: 'att-1', ...value })),
  };
}

describe('AttendanceClockService 裝置防代打', () => {
  const deviceId = 'Device-ABC';
  const deviceHash = createHmac('sha256', 'test-device-secret')
    .update(deviceId.toLowerCase())
    .digest('hex');

  let attendanceRepo: MockRepo<Attendance>;
  let employeeRepo: MockRepo<Employee>;
  let leaveRepo: MockRepo<LeaveRequest>;
  let shiftRepo: MockRepo<Shift>;
  let service: AttendanceClockService;

  beforeEach(() => {
    attendanceRepo = repo<Attendance>();
    employeeRepo = repo<Employee>();
    leaveRepo = repo<LeaveRequest>();
    shiftRepo = repo<Shift>();

    employeeRepo.findOne?.mockResolvedValue({
      id: 'emp-1',
      shiftId: 'shift-1',
      shift: { startTime: '08:30' },
    });
    leaveRepo.find?.mockResolvedValue([]);

    service = new AttendanceClockService(
      attendanceRepo as unknown as Repository<Attendance>,
      employeeRepo as unknown as Repository<Employee>,
      leaveRepo as unknown as Repository<LeaveRequest>,
      repo<Department>() as unknown as Repository<Department>,
      shiftRepo as unknown as Repository<Shift>,
      {
        validateLocationAndWifi: jest.fn().mockResolvedValue({ method: 'gps' }),
      } as unknown as AttendanceLocationService,
      {
        detectOnClockIn: jest.fn().mockResolvedValue([]),
        detectOnClockOut: jest.fn().mockResolvedValue([]),
        calculateExpectedClockOut: jest.fn(() => new Date(Date.now() - 1000)),
        calculateOvertimeStart: jest.fn(() => new Date(Date.now() + 60 * 60 * 1000)),
      } as unknown as AnomalyDetectionService,
      { sendReminderToMany: jest.fn() } as unknown as NotificationsService,
      { isNonWorkDay: jest.fn().mockResolvedValue(false) } as unknown as WorkCalendarService,
      {
        get: jest.fn((key: string) => (key === 'DEVICE_HASH_SECRET' ? 'test-device-secret' : null)),
        getOrThrow: jest.fn(() => 'jwt-secret'),
      } as unknown as ConfigService,
    );
  });

  it('同一裝置同日已替其他員工上班打卡時阻擋', async () => {
    attendanceRepo.findOne?.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'conflict' });

    await expect(
      service.clockIn('emp-2', {
        method: 'gps',
        lat: 25,
        lng: 121,
        deviceId,
        devicePlatform: 'ios',
      }),
    ).rejects.toMatchObject<Partial<BusinessException>>({
      code: 'DEVICE_ALREADY_CLOCKED_IN_TODAY',
    });
  });

  it('同一裝置同日已替其他員工下班打卡時阻擋', async () => {
    attendanceRepo.findOne
      ?.mockResolvedValueOnce({
        id: 'att-1',
        employeeId: 'emp-2',
        date: '2026-05-03',
        clockIn: new Date(Date.now() - 8 * 60 * 60 * 1000),
        clockOut: null,
      })
      .mockResolvedValueOnce({ id: 'conflict' });

    await expect(
      service.clockOut('emp-2', {
        method: 'gps',
        lat: 25,
        lng: 121,
        deviceId,
        devicePlatform: 'android',
      }),
    ).rejects.toMatchObject<Partial<BusinessException>>({
      code: 'DEVICE_ALREADY_CLOCKED_OUT_TODAY',
    });
  });

  it('打卡成功時只保存裝置 hash，不保存原始裝置識別碼', async () => {
    attendanceRepo.findOne?.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    await service.clockIn('emp-1', {
      method: 'gps',
      lat: 25,
      lng: 121,
      deviceId,
      devicePlatform: 'ios',
      deviceModel: 'iPhone',
    });

    const saved = attendanceRepo.save?.mock.calls[0]?.[0] as Attendance;
    expect(saved.clockInDeviceHash).toBe(deviceHash);
    expect(saved.clockInDeviceHash).not.toBe(deviceId);
    expect(saved.clockInDevicePlatform).toBe('ios');
    expect(saved.clockInDeviceModel).toBe('iPhone');
  });

  it('下班外勤打卡會將當日出勤標記為外勤', async () => {
    attendanceRepo.findOne
      ?.mockResolvedValueOnce({
        id: 'att-1',
        employeeId: 'emp-1',
        date: '2026-05-03',
        clockIn: new Date(Date.now() - 10 * 60 * 60 * 1000),
        clockOut: null,
        isRemote: false,
      })
      .mockResolvedValueOnce(null);

    await service.clockOut('emp-1', {
      method: 'gps',
      deviceId,
      isRemote: true,
      photoUrl: 'https://storage.example/remote-out.jpg',
    });

    const saved = attendanceRepo.save?.mock.calls[0]?.[0] as Attendance;
    expect(saved.isRemote).toBe(true);
    expect(saved.clockOutPhotoUrl).toBe('https://storage.example/remote-out.jpg');
  });

  it('裝置衝突回傳 409', async () => {
    attendanceRepo.findOne?.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'conflict' });

    try {
      await service.clockIn('emp-2', { method: 'gps', deviceId });
      fail('應該阻擋同裝置代打');
    } catch (error) {
      expect(error).toBeInstanceOf(BusinessException);
      expect((error as BusinessException).code).toBe('DEVICE_ALREADY_CLOCKED_IN_TODAY');
      expect((error as BusinessException).getStatus()).toBe(HttpStatus.CONFLICT);
    }
  });
});
