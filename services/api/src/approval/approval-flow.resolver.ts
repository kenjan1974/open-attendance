import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Department } from '../departments/entities/department.entity';
import { CompanySettings } from '../settings/entities/company-settings.entity';
import { ApprovalFlow, ApprovalStep, RequestType } from './interfaces/approval-flow.interface';

@Injectable()
export class ApprovalFlowResolver {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(Department)
    private readonly departmentRepo: Repository<Department>,
    @InjectRepository(CompanySettings)
    private readonly settingsRepo: Repository<CompanySettings>,
  ) {}

  /**
   * 計算簽核鏈
   */
  async resolve(
    applicant: Employee,
    requestType: RequestType,
    options?: { leaveDays?: number; needsApproval?: boolean },
  ): Promise<ApprovalFlow> {
    if (requestType === 'leave' && options?.needsApproval === false) {
      return { steps: [], notifyOnComplete: [] };
    }

    const topManager = await this.getTopManager();
    const settings = await this.getSettings();
    const hrManagerId = await this.getHrManagerId(settings);

    const isTop = applicant.isTopManager;
    const isDeptMgr = await this.isDepartmentManager(applicant.id);
    const isHrMgr = hrManagerId === applicant.id;

    switch (requestType) {
      case 'leave':
        return this.resolveLeaveFlow(
          applicant,
          isTop,
          isDeptMgr,
          isHrMgr,
          topManager,
          hrManagerId,
          options?.leaveDays ?? 0,
        );
      case 'overtime':
        return this.resolveOvertimeFlow(applicant, isTop, isDeptMgr, topManager);
      case 'makeup':
        return this.resolveMakeupFlow(applicant, isTop);
      default:
        throw new BadRequestException('未知的申請類型');
    }
  }

  /**
   * 請假單簽核鏈
   */
  private resolveLeaveFlow(
    applicant: Employee,
    isTop: boolean,
    isDeptMgr: boolean,
    isHrMgr: boolean,
    topManager: Employee,
    hrManagerId: string | null,
    leaveDays: number,
  ): ApprovalFlow {
    const steps: ApprovalStep[] = [];
    const notifyOnComplete: string[] = [applicant.id];

    if (isTop) {
      // 老闆自己請假 → 無需簽核（或依公司需求）
      return { steps: [], notifyOnComplete: [] };
    }

    if (isDeptMgr || isHrMgr) {
      // 部門主管 / 人事主管 → 老闆簽
      steps.push({ step: 1, approverId: topManager.id });
      if (!isHrMgr && hrManagerId) notifyOnComplete.push(hrManagerId);
    } else {
      // 一般員工
      const directManagerId = this.getDirectManagerId(applicant);
      if (!directManagerId) {
        throw new BadRequestException('員工所屬部門無主管，無法建立簽核鏈');
      }
      steps.push({ step: 1, approverId: directManagerId });

      if (leaveDays >= 3) {
        // ≥ 3 天需老闆二次簽核
        steps.push({ step: 2, approverId: topManager.id });
      } else {
        // < 3 天通知老闆
        notifyOnComplete.push(topManager.id);
      }
      if (hrManagerId) notifyOnComplete.push(hrManagerId);
    }

    return { steps, notifyOnComplete };
  }

  /**
   * 加班單簽核鏈（假日/颱風）
   */
  private resolveOvertimeFlow(
    applicant: Employee,
    isTop: boolean,
    isDeptMgr: boolean,
    topManager: Employee,
  ): ApprovalFlow {
    if (isTop) {
      return { steps: [], notifyOnComplete: [] };
    }

    const steps: ApprovalStep[] = [];
    const notifyOnComplete: string[] = [applicant.id];

    if (isDeptMgr) {
      steps.push({ step: 1, approverId: topManager.id });
    } else {
      const directManagerId = this.getDirectManagerId(applicant);
      if (!directManagerId) {
        throw new BadRequestException('員工所屬部門無主管，無法建立簽核鏈');
      }
      steps.push({ step: 1, approverId: directManagerId });
      steps.push({ step: 2, approverId: topManager.id });
    }

    return { steps, notifyOnComplete };
  }

  /**
   * 補卡單簽核鏈
   */
  private resolveMakeupFlow(applicant: Employee, isTop: boolean): ApprovalFlow {
    if (isTop) {
      return { steps: [], notifyOnComplete: [] };
    }

    const directManagerId = this.getDirectManagerId(applicant);
    if (!directManagerId) {
      throw new BadRequestException('員工所屬部門無主管，無法建立簽核鏈');
    }

    return {
      steps: [{ step: 1, approverId: directManagerId }],
      notifyOnComplete: [applicant.id],
    };
  }

  // ── Helpers ──

  private getDirectManagerId(applicant: Employee): string | null {
    return applicant.department?.managerId ?? null;
  }

  async getTopManager(): Promise<Employee> {
    const top = await this.employeeRepo.findOne({
      where: { isTopManager: true, status: 'active' },
    });
    if (!top) {
      throw new BadRequestException('尚未設定最高主管（is_top_manager），無法建立簽核鏈');
    }
    return top;
  }

  private async getSettings(): Promise<CompanySettings> {
    const settings = await this.settingsRepo.findOne({ where: {} });
    if (!settings) throw new BadRequestException('公司設定不存在');
    return settings;
  }

  private async getHrManagerId(settings: CompanySettings): Promise<string | null> {
    if (!settings.hrDepartmentId) return null;
    const dept = await this.departmentRepo.findOne({
      where: { id: settings.hrDepartmentId },
    });
    return dept?.managerId ?? null;
  }

  async isDepartmentManager(employeeId: string): Promise<boolean> {
    const dept = await this.departmentRepo.findOne({
      where: { managerId: employeeId },
    });
    return !!dept;
  }
}
