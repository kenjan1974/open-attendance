import { Repository } from 'typeorm';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { Holiday } from '../holidays/entities/holiday.entity';
import { ANOMALY_STATUS, ANOMALY_TYPE } from './anomaly.constants';
import { AnomalyService } from './anomaly.service';
import { AnomalyRecord } from './entities/anomaly-record.entity';

type MockRepo<T> = {
  readonly entity?: T;
  find: jest.Mock;
  save: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    find: jest.fn(),
    save: jest.fn(),
  };
}

describe('AnomalyService', () => {
  it('批次偵測會以集中常數寫入 missing_attendance 異常', async () => {
    const anomalyRepo = createMockRepo<AnomalyRecord>();
    const attendanceRepo = createMockRepo<Attendance>();
    const employeeRepo = createMockRepo<Employee>();
    const holidayRepo = createMockRepo<Holiday>();

    employeeRepo.find.mockResolvedValue([
      { id: 'emp-001', name: '王小明', role: 1, noClockRequired: false },
    ]);
    holidayRepo.find.mockResolvedValue([]);
    attendanceRepo.find.mockResolvedValue([]);
    anomalyRepo.find.mockResolvedValue([]);
    anomalyRepo.save.mockResolvedValue([]);

    const service = new AnomalyService(
      anomalyRepo as unknown as Repository<AnomalyRecord>,
      attendanceRepo as unknown as Repository<Attendance>,
      employeeRepo as unknown as Repository<Employee>,
      holidayRepo as unknown as Repository<Holiday>,
    );

    const result = await service.batchDetect('2026-04-27', '2026-04-27');

    expect(result).toEqual({ created: 1, skipped: 0 });
    expect(anomalyRepo.save).toHaveBeenCalledWith([
      expect.objectContaining({
        employeeId: 'emp-001',
        date: '2026-04-27',
        anomalyType: ANOMALY_TYPE.MISSING_ATTENDANCE,
        status: ANOMALY_STATUS.PENDING,
      }),
    ]);
  });
});
