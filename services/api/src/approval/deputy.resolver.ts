import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';

@Injectable()
export class DeputyResolver {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepo: Repository<LeaveRequest>,
  ) {}

  /**
   * 解析實際簽核人：若原簽核人今天有核准的請假且有設代理人，替換為代理人
   * 代理人也請假時不遞迴，回退到原簽核人
   */
  async resolveActualApprover(approverId: string): Promise<string> {
    const isOnLeave = await this.isOnApprovedLeaveToday(approverId);
    if (!isOnLeave) return approverId;

    const approver = await this.employeeRepo.findOne({
      where: { id: approverId },
    });
    if (!approver?.deputyId) return approverId;

    // 代理人也請假 → 不遞迴，回退原簽核人
    const deputyOnLeave = await this.isOnApprovedLeaveToday(approver.deputyId);
    if (deputyOnLeave) return approverId;

    return approver.deputyId;
  }

  /**
   * 檢查某員工今天是否有已核准的請假
   */
  private async isOnApprovedLeaveToday(employeeId: string): Promise<boolean> {
    const today = new Date().toISOString().slice(0, 10);
    const count = await this.leaveRequestRepo.count({
      where: {
        employeeId,
        overallStatus: 'approved',
        startDate: LessThanOrEqual(today),
        endDate: MoreThanOrEqual(today),
      },
    });
    return count > 0;
  }
}
