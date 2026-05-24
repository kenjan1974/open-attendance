import { Repository } from 'typeorm';
import { ANOMALY_STATUS, ANOMALY_TYPE } from '../anomaly/anomaly.constants';
import { AnomalyRecord } from '../anomaly/entities/anomaly-record.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { Attendance } from './entities/attendance.entity';
import { AnomalyDetectionService } from './anomaly-detection.service';

type MockRepo<T> = {
  readonly entity?: T;
  findOne: jest.Mock;
  save: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    findOne: jest.fn(),
    save: jest.fn(),
  };
}

describe('AnomalyDetectionService', () => {
  it('下班即時偵測會以集中常數寫入 overtime 異常', async () => {
    const anomalyRepo = createMockRepo<AnomalyRecord>();
    const service = new AnomalyDetectionService(
      anomalyRepo as unknown as Repository<AnomalyRecord>,
    );

    const attendance = {
      employeeId: 'emp-001',
      date: '2026-04-27',
      clockIn: new Date(2026, 3, 27, 8, 30),
      clockOut: new Date(2026, 3, 27, 21, 0),
    } as Attendance;
    const shift = {
      startTime: '08:30:00',
    } as Shift;

    const detected = await service.detectOnClockOut(attendance, shift);

    expect(detected).toHaveLength(1);
    expect(anomalyRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: attendance.employeeId,
        date: attendance.date,
        anomalyType: ANOMALY_TYPE.OVERTIME,
        status: ANOMALY_STATUS.PENDING,
      }),
    );
  });

  it('外勤上班打卡不建立 Wi-Fi 異常', async () => {
    const anomalyRepo = createMockRepo<AnomalyRecord>();
    const service = new AnomalyDetectionService(
      anomalyRepo as unknown as Repository<AnomalyRecord>,
    );

    const detected = await service.detectOnClockIn(
      {
        employeeId: 'emp-001',
        date: '2026-05-03',
        clockIn: new Date(2026, 4, 3, 8, 30),
        clockInWifiSsid: null,
        isRemote: true,
        photoUrl: 'https://storage.example/remote.jpg',
      } as Attendance,
      null,
    );

    expect(detected).toEqual([]);
    expect(anomalyRepo.save).not.toHaveBeenCalled();
  });

  it('外勤下班打卡不建立 Wi-Fi 異常', async () => {
    const anomalyRepo = createMockRepo<AnomalyRecord>();
    const service = new AnomalyDetectionService(
      anomalyRepo as unknown as Repository<AnomalyRecord>,
    );

    const detected = await service.detectOnClockOut(
      {
        employeeId: 'emp-001',
        date: '2026-05-03',
        clockIn: new Date(2026, 4, 3, 8, 30),
        clockOut: new Date(2026, 4, 3, 18, 0),
        clockOutWifiSsid: null,
        isRemote: true,
        clockOutPhotoUrl: 'https://storage.example/remote-out.jpg',
      } as Attendance,
      null,
    );

    expect(detected).toEqual([]);
    expect(anomalyRepo.save).not.toHaveBeenCalled();
  });

  it('非外勤打卡也不再建立 Wi-Fi 異常', async () => {
    const anomalyRepo = createMockRepo<AnomalyRecord>();
    const service = new AnomalyDetectionService(
      anomalyRepo as unknown as Repository<AnomalyRecord>,
    );

    const detected = await service.detectOnClockIn(
      {
        employeeId: 'emp-001',
        date: '2026-05-03',
        clockIn: new Date(2026, 4, 3, 8, 30),
        clockInWifiSsid: null,
        isRemote: false,
      } as Attendance,
      null,
    );

    expect(detected).toEqual([]);
    expect(anomalyRepo.save).not.toHaveBeenCalled();
  });

  it('外勤但遲到仍照常建立時間異常', async () => {
    const anomalyRepo = createMockRepo<AnomalyRecord>();
    const service = new AnomalyDetectionService(
      anomalyRepo as unknown as Repository<AnomalyRecord>,
    );

    const detected = await service.detectOnClockIn(
      {
        employeeId: 'emp-001',
        date: '2026-05-03',
        clockIn: new Date(2026, 4, 3, 10, 10),
        clockInWifiSsid: null,
        isRemote: true,
        photoUrl: 'https://storage.example/remote.jpg',
      } as Attendance,
      { startTime: '08:30:00' } as Shift,
    );

    expect(detected[0]).toContain('遲到');
    expect(anomalyRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        anomalyType: ANOMALY_TYPE.LATE,
        status: ANOMALY_STATUS.PENDING,
      }),
    );
  });
});
