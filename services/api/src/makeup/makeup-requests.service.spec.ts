import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { MakeupRequest } from './entities/makeup-request.entity';
import { MakeupRequestsService } from './makeup-requests.service';

type MockRepo<T> = {
  readonly entity?: T;
  findOne: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    findOne: jest.fn(),
  };
}

describe('MakeupRequestsService.findOne', () => {
  let repo: MockRepo<MakeupRequest>;
  let service: MakeupRequestsService;

  const request = {
    id: 'makeup-001',
    employeeId: 'employee-001',
    step1ApproverId: 'approver-001',
    step2ApproverId: null,
  } as MakeupRequest;

  beforeEach(() => {
    repo = createMockRepo<MakeupRequest>();
    repo.findOne.mockResolvedValue(request);

    service = new MakeupRequestsService(
      repo as unknown as Repository<MakeupRequest>,
      createMockRepo<Attendance>() as unknown as Repository<Attendance>,
      createMockRepo<Employee>() as unknown as Repository<Employee>,
      {} as never, // DataSource
      {} as never,
      {} as never,
      {} as never,
    );
  });

  it('允許管理角色查看單筆補卡詳情', async () => {
    await expect(
      service.findOne('makeup-001', { id: 'manager-001', role: 1 } as Employee),
    ).resolves.toBe(request);
  });

  it('拒絕一般員工查看他人補卡詳情', async () => {
    await expect(
      service.findOne('makeup-001', { id: 'employee-002', role: 2 } as Employee),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('MakeupRequestsService.onApproved (時間解析)', () => {
  const buildService = () => {
    const service = new MakeupRequestsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    return service as unknown as {
      onApproved: (req: MakeupRequest, manager: unknown) => Promise<void>;
    };
  };

  const buildManager = () => {
    const saved: { entity?: Attendance } = {};
    const manager = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((_: unknown, data: Partial<Attendance>) => data as Attendance),
      save: jest.fn(async (_: unknown, entity: Attendance) => {
        saved.entity = entity;
        return entity;
      }),
    };
    return { manager, saved };
  };

  it('makeupTime 為 PG time 格式 "08:30:00" 時能正確組成有效 Date', async () => {
    const { manager, saved } = buildManager();
    const req = {
      employeeId: 'emp-1',
      date: '2026-05-08',
      makeupTime: '08:30:00',
      type: 'clock_in',
    } as unknown as MakeupRequest;

    await buildService().onApproved(req, manager);

    expect(saved.entity?.clockIn).toBeInstanceOf(Date);
    expect(Number.isNaN((saved.entity!.clockIn as Date).getTime())).toBe(false);
  });

  it('makeupTime 為 DTO 短格式 "08:30" 時也能正確解析', async () => {
    const { manager, saved } = buildManager();
    const req = {
      employeeId: 'emp-1',
      date: '2026-05-08',
      makeupTime: '08:30',
      type: 'clock_out',
    } as unknown as MakeupRequest;

    await buildService().onApproved(req, manager);

    expect(saved.entity?.clockOut).toBeInstanceOf(Date);
    expect(Number.isNaN((saved.entity!.clockOut as Date).getTime())).toBe(false);
  });
});
