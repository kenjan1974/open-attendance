import { ForbiddenException } from '@nestjs/common';
import { Employee } from '../employees/entities/employee.entity';
import {
  assertCanReadApprovalRequest,
  canReadApprovalRequest,
  ApprovalRequestAccessTarget,
} from './request-access.util';

describe('request access util', () => {
  const request: ApprovalRequestAccessTarget = {
    employeeId: 'employee-001',
    step1ApproverId: 'approver-001',
    step2ApproverId: 'approver-002',
  };

  const user = (id: string, role = 2) => ({ id, role }) as Employee;

  it('允許申請人與簽核人查看申請單', () => {
    expect(canReadApprovalRequest(request, user('employee-001'))).toBe(true);
    expect(canReadApprovalRequest(request, user('approver-001'))).toBe(true);
    expect(canReadApprovalRequest(request, user('approver-002'))).toBe(true);
  });

  it('允許管理角色查看申請單', () => {
    for (const role of [1, 3, 4, 99]) {
      expect(canReadApprovalRequest(request, user('manager-001', role))).toBe(true);
    }
  });

  it('拒絕非本人、非簽核人、非管理角色查看申請單', () => {
    expect(canReadApprovalRequest(request, user('employee-002'))).toBe(false);
    expect(() => assertCanReadApprovalRequest(request, user('employee-002'))).toThrow(
      ForbiddenException,
    );
  });
});
