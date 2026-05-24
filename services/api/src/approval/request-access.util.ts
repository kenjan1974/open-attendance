import { ForbiddenException } from '@nestjs/common';
import { Employee } from '../employees/entities/employee.entity';

const REQUEST_ADMIN_ROLES = new Set([1, 3, 4, 99]);

type RequestAccessUser = Pick<Employee, 'id' | 'role'>;

export interface ApprovalRequestAccessTarget {
  employeeId: string;
  step1ApproverId: string | null;
  step2ApproverId: string | null;
}

export function canReadApprovalRequest(
  request: ApprovalRequestAccessTarget,
  user: RequestAccessUser,
): boolean {
  return (
    REQUEST_ADMIN_ROLES.has(user.role) ||
    request.employeeId === user.id ||
    request.step1ApproverId === user.id ||
    request.step2ApproverId === user.id
  );
}

export function assertCanReadApprovalRequest(
  request: ApprovalRequestAccessTarget,
  user: RequestAccessUser,
): void {
  if (!canReadApprovalRequest(request, user)) {
    throw new ForbiddenException('無權限查看此申請單');
  }
}
