import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { OvertimeRequest } from './entities/overtime-request.entity';
import { OvertimeRequestsService } from './overtime-requests.service';

type MockRepo<T> = {
  readonly entity?: T;
  findOne: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    findOne: jest.fn(),
  };
}

describe('OvertimeRequestsService.findOne', () => {
  let repo: MockRepo<OvertimeRequest>;
  let service: OvertimeRequestsService;

  const request = {
    id: 'overtime-001',
    employeeId: 'employee-001',
    step1ApproverId: null,
    step2ApproverId: 'approver-002',
  } as OvertimeRequest;

  beforeEach(() => {
    repo = createMockRepo<OvertimeRequest>();
    repo.findOne.mockResolvedValue(request);

    service = new OvertimeRequestsService(
      repo as unknown as Repository<OvertimeRequest>,
      createMockRepo<Employee>() as unknown as Repository<Employee>,
      {} as never, // DataSource
      {} as never,
      {} as never,
      {} as never,
    );
  });

  it('允許第二關簽核人查看單筆加班詳情', async () => {
    await expect(
      service.findOne('overtime-001', { id: 'approver-002', role: 2 } as Employee),
    ).resolves.toBe(request);
  });

  it('拒絕一般員工查看他人加班詳情', async () => {
    await expect(
      service.findOne('overtime-001', { id: 'employee-002', role: 2 } as Employee),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
