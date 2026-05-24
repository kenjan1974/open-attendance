/// <reference types="jest" />

import { ObjectLiteral, Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Department } from '../departments/entities/department.entity';
import { CompanySettings } from '../settings/entities/company-settings.entity';
import { ApprovalFlowResolver } from './approval-flow.resolver';

function createRepo<T extends ObjectLiteral>() {
  return {
    findOne: jest.fn(),
  } as unknown as Repository<T>;
}

describe('ApprovalFlowResolver', () => {
  let employeeRepo: Repository<Employee>;
  let departmentRepo: Repository<Department>;
  let settingsRepo: Repository<CompanySettings>;
  let resolver: ApprovalFlowResolver;

  beforeEach(() => {
    employeeRepo = createRepo<Employee>();
    departmentRepo = createRepo<Department>();
    settingsRepo = createRepo<CompanySettings>();

    (employeeRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'top-manager-001',
      isTopManager: true,
      status: 'active',
    });
    (settingsRepo.findOne as jest.Mock).mockResolvedValue({ hrDepartmentId: null });
    (departmentRepo.findOne as jest.Mock).mockResolvedValue(null);

    resolver = new ApprovalFlowResolver(employeeRepo, departmentRepo, settingsRepo);
    jest.spyOn(resolver, 'isDepartmentManager').mockResolvedValue(false);
  });

  it('請假 needsApproval=false 時不建立簽核鏈', async () => {
    const flow = await resolver.resolve(
      {
        id: 'emp-001',
        isTopManager: false,
        department: { managerId: 'manager-001' },
      } as Employee,
      'leave',
      { leaveDays: 1, needsApproval: false },
    );

    expect(flow.steps).toEqual([]);
  });

  it('特休 needsApproval=true 時仍需走主管簽核', async () => {
    const flow = await resolver.resolve(
      {
        id: 'emp-001',
        isTopManager: false,
        department: { managerId: 'manager-001' },
      } as Employee,
      'leave',
      { leaveDays: 1, needsApproval: true },
    );

    expect(flow.steps).toEqual([{ step: 1, approverId: 'manager-001' }]);
  });
});
