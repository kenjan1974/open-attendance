import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveBalance } from './entities/leave-balance.entity';
import { LeaveRequest } from './entities/leave-request.entity';
import { LeaveType } from './entities/leave-type.entity';
import { LeaveRequestsService } from './leave-requests.service';

type MockRepo<T> = {
  readonly entity?: T;
  findOne: jest.Mock;
  create: jest.Mock;
  createQueryBuilder: jest.Mock;
};

type TransactionManagerMock = {
  query: jest.Mock;
  createQueryBuilder: jest.Mock;
  save: jest.Mock;
};

type TransactionCallback = (manager: TransactionManagerMock) => Promise<unknown>;

type LeaveRequestsServiceTestAccess = {
  adjustBalance: (...args: unknown[]) => Promise<void>;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    findOne: jest.fn(),
    create: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
}

describe('LeaveRequestsService.findOne', () => {
  let repo: MockRepo<LeaveRequest>;
  let service: LeaveRequestsService;

  const request = {
    id: 'leave-001',
    employeeId: 'employee-001',
    step1ApproverId: 'approver-001',
    step2ApproverId: null,
  } as LeaveRequest;

  beforeEach(() => {
    repo = createMockRepo<LeaveRequest>();
    repo.findOne.mockResolvedValue(request);

    service = new LeaveRequestsService(
      repo as unknown as Repository<LeaveRequest>,
      createMockRepo<LeaveType>() as unknown as Repository<LeaveType>,
      createMockRepo<LeaveBalance>() as unknown as Repository<LeaveBalance>,
      createMockRepo<Employee>() as unknown as Repository<Employee>,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
  });

  it('允許簽核人查看單筆請假詳情', async () => {
    await expect(
      service.findOne('leave-001', { id: 'approver-001', role: 2 } as Employee),
    ).resolves.toBe(request);
  });

  it('拒絕一般員工查看他人請假詳情', async () => {
    await expect(
      service.findOne('leave-001', { id: 'employee-002', role: 2 } as Employee),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('LeaveRequestsService.create', () => {
  let repo: MockRepo<LeaveRequest>;
  let leaveTypeRepo: MockRepo<LeaveType>;
  let leaveBalanceRepo: MockRepo<LeaveBalance>;
  let employeeRepo: MockRepo<Employee>;
  let dataSource: { transaction: jest.Mock };
  let flowResolver: { resolve: jest.Mock };
  let approvalService: Record<string, never>;
  let notificationsService: { sendToMany: jest.Mock };
  let leaveCalculationService: { calculate: jest.Mock };
  let transactionManager: TransactionManagerMock;
  let service: LeaveRequestsService;

  const applicant = { id: 'employee-001', name: '測試員工' } as Employee;
  const leaveType = {
    id: 'leave-type-001',
    name: '公假',
    isActive: true,
    isBackendGranted: false,
    needsApproval: true,
  } as LeaveType;
  const calculation = {
    startDate: '2026-03-11',
    endDate: '2026-03-11',
    startTime: '14:00',
    endTime: '18:00',
    unit: 'half_day',
    hours: 4,
    chargeDays: 0.5,
    leaveDaysForApproval: 0.5,
  };
  const createDto = {
    leaveTypeId: 'leave-type-001',
    startDate: '2026-03-11',
    endDate: '2026-03-11',
    unit: 'half_day',
  };

  function createOverlapQueryBuilder(overlap: LeaveRequest | null) {
    return {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(overlap),
    };
  }

  beforeEach(() => {
    repo = createMockRepo<LeaveRequest>();
    leaveTypeRepo = createMockRepo<LeaveType>();
    leaveBalanceRepo = createMockRepo<LeaveBalance>();
    employeeRepo = createMockRepo<Employee>();
    flowResolver = {
      resolve: jest.fn().mockResolvedValue({
        steps: [{ approverId: 'approver-001' }],
        notifyOnComplete: [],
      }),
    };
    approvalService = {};
    notificationsService = { sendToMany: jest.fn().mockResolvedValue(undefined) };
    leaveCalculationService = {
      calculate: jest.fn().mockResolvedValue(calculation),
    };

    leaveTypeRepo.findOne.mockResolvedValue(leaveType);
    employeeRepo.findOne.mockResolvedValue({ ...applicant, department: null });
    repo.create.mockImplementation((value) => value);
    repo.createQueryBuilder.mockImplementation(() => {
      throw new Error('should not query overlap outside transaction');
    });

    dataSource = {
      transaction: jest.fn(async (callback: TransactionCallback) => {
        transactionManager = {
          query: jest.fn().mockResolvedValue(undefined),
          createQueryBuilder: jest.fn().mockReturnValue(createOverlapQueryBuilder(null)),
          save: jest.fn().mockImplementation(async (_entity, entity) => ({
            id: 'leave-001',
            ...entity,
          })),
        };
        return callback(transactionManager);
      }),
    };

    service = new LeaveRequestsService(
      repo as unknown as Repository<LeaveRequest>,
      leaveTypeRepo as unknown as Repository<LeaveType>,
      leaveBalanceRepo as unknown as Repository<LeaveBalance>,
      employeeRepo as unknown as Repository<Employee>,
      dataSource as never,
      flowResolver as never,
      approvalService as never,
      notificationsService as never,
      leaveCalculationService as never,
    );

    (service as unknown as LeaveRequestsServiceTestAccess).adjustBalance = async () => undefined;
  });

  it('會在 transaction 內先取得 advisory lock 再檢查 overlap', async () => {
    await service.create(createDto as never, applicant);

    expect(transactionManager.query).toHaveBeenCalledWith(
      'SELECT pg_advisory_xact_lock(hashtext($1))',
      ['leave-request-create:employee-001'],
    );
    expect(transactionManager.createQueryBuilder).toHaveBeenCalledWith(LeaveRequest, 'lr');
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('若鎖內發現重疊假單就拒絕建立', async () => {
    dataSource.transaction.mockImplementationOnce(async (callback: TransactionCallback) => {
      const manager = {
        query: jest.fn().mockResolvedValue(undefined),
        createQueryBuilder: jest.fn().mockReturnValue(
          createOverlapQueryBuilder({
            id: 'leave-existing',
            startDate: '2026-03-11',
            endDate: '2026-03-11',
          } as LeaveRequest),
        ),
        save: jest.fn(),
      };
      return callback(manager);
    });

    await expect(service.create(createDto as never, applicant)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
