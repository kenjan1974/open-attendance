import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { ScheduleAssignment } from './entities/schedule-assignment.entity';
import { SchedulesService } from './schedules.service';

describe('SchedulesService', () => {
  let repo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock; delete: jest.Mock };
  let employeeRepo: { findOne: jest.Mock };
  let shiftRepo: { findOne: jest.Mock };
  let service: SchedulesService;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn((value: Partial<ScheduleAssignment>) => value),
      save: jest.fn(async (value: Partial<ScheduleAssignment>) => ({ id: 'schedule-1', ...value })),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    employeeRepo = { findOne: jest.fn().mockResolvedValue({ id: 'emp-1' }) };
    shiftRepo = { findOne: jest.fn().mockResolvedValue({ id: 'shift-1' }) };
    service = new SchedulesService(
      repo as unknown as Repository<ScheduleAssignment>,
      employeeRepo as unknown as Repository<Employee>,
      shiftRepo as unknown as Repository<Shift>,
    );
  });

  it('沒有既有排班時建立新指派', async () => {
    repo.findOne.mockResolvedValue(null);

    await service.upsert({ employeeId: 'emp-1', date: '2026-05-24', shiftId: 'shift-1' });

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: 'emp-1', date: '2026-05-24' }),
    );
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: 'emp-1', date: '2026-05-24', shiftId: 'shift-1' }),
    );
  });

  it('員工不存在時不建立排班', async () => {
    employeeRepo.findOne.mockResolvedValue(null);

    await expect(
      service.upsert({ employeeId: 'missing', date: '2026-05-24', shiftId: 'shift-1' }),
    ).rejects.toThrow('員工不存在或已停用');
    expect(repo.save).not.toHaveBeenCalled();
  });
});
