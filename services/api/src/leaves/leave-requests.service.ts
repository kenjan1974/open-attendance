import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager } from 'typeorm';
import { LeaveRequest } from './entities/leave-request.entity';
import { LeaveType } from './entities/leave-type.entity';
import { LeaveBalance } from './entities/leave-balance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalFlowResolver } from '../approval/approval-flow.resolver';
import { ApprovalService } from '../approval/approval.service';
import { assertCanReadApprovalRequest } from '../approval/request-access.util';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestPreviewResponseDto } from './dto/leave-request-preview-response.dto';
import { PreviewLeaveRequestDto } from './dto/preview-leave-request.dto';
import { QueryLeaveRequestDto } from './dto/query-leave-request.dto';
import { LeaveCalculationService } from './leave-calculation.service';

@Injectable()
export class LeaveRequestsService {
  constructor(
    @InjectRepository(LeaveRequest)
    private readonly repo: Repository<LeaveRequest>,
    @InjectRepository(LeaveType)
    private readonly leaveTypeRepo: Repository<LeaveType>,
    @InjectRepository(LeaveBalance)
    private readonly leaveBalanceRepo: Repository<LeaveBalance>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly flowResolver: ApprovalFlowResolver,
    private readonly approvalService: ApprovalService,
    private readonly notificationsService: NotificationsService,
    private readonly leaveCalculationService: LeaveCalculationService,
  ) {}

  async preview(
    dto: PreviewLeaveRequestDto,
    applicant: Employee,
  ): Promise<LeaveRequestPreviewResponseDto> {
    const leaveType = await this.leaveTypeRepo.findOne({ where: { id: dto.leaveTypeId } });
    if (!leaveType) throw new BadRequestException('假別不存在');
    if (!leaveType.isActive) throw new BadRequestException('此假別已停用');

    const fullApplicant = await this.employeeRepo.findOne({
      where: { id: applicant.id },
      relations: ['department'],
    });
    if (!fullApplicant) throw new BadRequestException('員工不存在');

    const calculation = await this.leaveCalculationService.calculate(leaveType, dto);
    const flow = await this.flowResolver.resolve(fullApplicant, 'leave', {
      leaveDays: calculation.leaveDaysForApproval,
      needsApproval: leaveType.needsApproval,
    });

    return {
      leaveTypeId: leaveType.id,
      leaveTypeName: leaveType.name,
      startDate: calculation.startDate,
      endDate: calculation.endDate,
      unit: calculation.unit,
      hours: calculation.hours,
      chargeDays: calculation.chargeDays,
      workDays: calculation.workDays,
      calendarDays: calculation.calendarDays,
      autoFilledEndDate: calculation.autoFilledEndDate,
      isContinuous: calculation.isContinuous,
      requiresApproval: flow.steps.length > 0,
      miscarriageSubtype: dto.miscarriageSubtype ?? null,
      startTime: calculation.startTime,
      endTime: calculation.endTime,
    };
  }

  async create(dto: CreateLeaveRequestDto, applicant: Employee): Promise<LeaveRequest> {
    const leaveType = await this.leaveTypeRepo.findOne({ where: { id: dto.leaveTypeId } });
    if (!leaveType) throw new BadRequestException('假別不存在');
    if (!leaveType.isActive) throw new BadRequestException('此假別已停用');

    const calculation = await this.leaveCalculationService.calculate(leaveType, dto);

    // backend-granted 假別需要 Admin 授予
    if (leaveType.isBackendGranted) {
      // 只是提醒，不阻擋申請，但需要簽核
    }

    // 載入申請人 department 關聯
    const fullApplicant = await this.employeeRepo.findOne({
      where: { id: applicant.id },
      relations: ['department'],
    });
    if (!fullApplicant) throw new BadRequestException('員工不存在');

    // 計算簽核鏈
    const flow = await this.flowResolver.resolve(fullApplicant, 'leave', {
      leaveDays: calculation.leaveDaysForApproval,
      needsApproval: leaveType.needsApproval,
    });

    // 建立請假單並同步扣假（同一交易確保原子性）
    const request = this.repo.create({
      employeeId: applicant.id,
      leaveTypeId: dto.leaveTypeId,
      startDate: calculation.startDate,
      endDate: calculation.endDate,
      startTime: calculation.startTime,
      endTime: calculation.endTime,
      unit: calculation.unit,
      hours: calculation.hours,
      reason: dto.reason ?? null,
      miscarriageSubtype: dto.miscarriageSubtype ?? null,
      attachmentUrl: dto.attachmentUrl ?? null,
      overallStatus: flow.steps.length === 0 ? 'approved' : 'pending',
      step1ApproverId: flow.steps[0]?.approverId ?? null,
      step1Status: flow.steps.length > 0 ? 'pending' : null,
      step2ApproverId: flow.steps[1]?.approverId ?? null,
      step2Status: null,
    });

    let saved: LeaveRequest;
    await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `leave-request-create:${applicant.id}`,
      ]);

      const overlap = await manager
        .createQueryBuilder(LeaveRequest, 'lr')
        .where('lr.employeeId = :eid', { eid: applicant.id })
        .andWhere('lr.overallStatus IN (:...statuses)', { statuses: ['pending', 'approved'] })
        .andWhere('lr.startDate <= :endDate', { endDate: calculation.endDate })
        .andWhere('lr.endDate >= :startDate', { startDate: calculation.startDate })
        .getOne();

      if (overlap) {
        throw new BadRequestException(
          `與現有請假單日期重疊（${overlap.startDate}~${overlap.endDate}）`,
        );
      }

      saved = await manager.save(LeaveRequest, request);
      await this.adjustBalance(
        saved.employeeId,
        saved.leaveTypeId,
        saved.startDate,
        calculation.chargeDays,
        manager,
      );
    });

    // 通知在交易提交後發送
    if (flow.steps.length === 0) {
      await this.notifyApproved(saved!, leaveType.needsApproval);
    } else {
      await this.notificationsService.sendToMany(
        [flow.steps[0].approverId],
        {
          type: 'approval_request',
          requestType: 'leave',
          applicantName: fullApplicant.name,
          summary: `${leaveType.name} ${calculation.startDate}~${calculation.endDate} (${calculation.hours}h)`,
        },
        'leave',
        saved!.id,
      );
    }

    return saved!;
  }

  async findAll(query: QueryLeaveRequestDto, currentUser: Employee) {
    const qb = this.repo
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.employee', 'emp')
      .leftJoinAndSelect('lr.leaveType', 'lt');

    // 非 Admin/老闆 只能看自己的
    if (currentUser.role === 2) {
      qb.andWhere('lr.employeeId = :uid', { uid: currentUser.id });
    }

    if (query.status) qb.andWhere('lr.overallStatus = :status', { status: query.status });
    if (query.employeeId) qb.andWhere('lr.employeeId = :eid', { eid: query.employeeId });
    if (query.departmentId) qb.andWhere('emp.departmentId = :did', { did: query.departmentId });
    if (query.startDate) qb.andWhere('lr.startDate >= :sd', { sd: query.startDate });
    if (query.endDate) qb.andWhere('lr.endDate <= :ed', { ed: query.endDate });

    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    qb.skip((page - 1) * limit).take(limit);
    qb.orderBy('lr.createdAt', 'DESC');

    const [rawData, total] = await qb.getManyAndCount();
    // TypeORM join 重複 + 實際 DB 重複（race condition 雙送）兩層去重
    const idSeen = new Set<string>();
    const contentSeen = new Set<string>();
    const data = rawData.filter((item) => {
      if (idSeen.has(item.id)) return false;
      idSeen.add(item.id);
      const key = `${item.employeeId}|${item.leaveTypeId}|${item.startDate}|${item.endDate}`;
      if (contentSeen.has(key)) return false;
      contentSeen.add(key);
      return true;
    });
    return { data, meta: { total, page, limit } };
  }

  private async loadOne(id: string): Promise<LeaveRequest> {
    const req = await this.repo.findOne({
      where: { id },
      relations: ['employee', 'leaveType', 'step1Approver', 'step2Approver'],
    });
    if (!req) throw new NotFoundException('請假單不存在');
    return req;
  }

  async findOne(id: string, currentUser: Employee): Promise<LeaveRequest> {
    const req = await this.loadOne(id);
    assertCanReadApprovalRequest(req, currentUser);
    return req;
  }

  async cancel(id: string, currentUser: Employee): Promise<LeaveRequest> {
    const req = await this.loadOne(id);
    if (req.employeeId !== currentUser.id) throw new ForbiddenException('只能撤銷自己的請假單');
    if (req.overallStatus !== 'pending') throw new BadRequestException('只能撤銷待審核的請假單');

    let saved: LeaveRequest;
    await this.dataSource.transaction(async (manager) => {
      req.overallStatus = 'cancelled';
      saved = await manager.save(LeaveRequest, req);
      await this.adjustBalance(
        req.employeeId,
        req.leaveTypeId,
        req.startDate,
        -(req.hours / 8),
        manager,
      );
    });

    const pendingApproverId =
      req.step1Status === 'pending' ? req.step1ApproverId : req.step2ApproverId;
    if (pendingApproverId) {
      await this.notificationsService.sendToMany(
        [pendingApproverId],
        {
          type: 'cancelled',
          requestType: 'leave',
          applicantName: currentUser.name,
          summary: `${req.startDate}~${req.endDate}`,
        },
        'leave',
        saved!.id,
      );
    }

    return saved!;
  }

  async approve(id: string, currentUser: Employee, note?: string): Promise<LeaveRequest> {
    let req = await this.findOne(id, currentUser);
    req = await this.approvalService.processApproval(
      req,
      currentUser.id,
      'approve',
      note,
      currentUser.role,
    );
    const saved = await this.repo.save(req);

    // 通知在 save 之後發送
    if (saved.overallStatus === 'approved') {
      await this.notifyApproved(saved, saved.leaveType?.needsApproval ?? true);
    } else {
      // 進入下一步 → 通知下一步簽核人
      if (saved.step2ApproverId && saved.step2Status === 'pending') {
        const applicant = await this.employeeRepo.findOne({ where: { id: saved.employeeId } });
        await this.notificationsService.sendToMany(
          [saved.step2ApproverId],
          {
            type: 'approval_request',
            requestType: 'leave',
            applicantName: applicant?.name ?? '',
            summary: `${saved.startDate}~${saved.endDate}`,
          },
          'leave',
          saved.id,
        );
      }
    }

    return saved;
  }

  async reject(id: string, currentUser: Employee, note?: string): Promise<LeaveRequest> {
    const reqBefore = await this.findOne(id, currentUser);
    let req = reqBefore;
    req = await this.approvalService.processApproval(
      req,
      currentUser.id,
      'reject',
      note,
      currentUser.role,
    );

    let saved: LeaveRequest;
    await this.dataSource.transaction(async (manager) => {
      saved = await manager.save(LeaveRequest, req);
      // 退件 → 還回假期餘額（同一交易確保原子性）
      if (saved.overallStatus === 'rejected') {
        await this.adjustBalance(
          reqBefore.employeeId,
          reqBefore.leaveTypeId,
          reqBefore.startDate,
          -(reqBefore.hours / 8),
          manager,
        );
      }
    });

    await this.notificationsService.sendToMany(
      [saved!.employeeId],
      {
        type: 'rejected',
        requestType: 'leave',
        applicantName: '',
        summary: `${saved!.startDate}~${saved!.endDate}`,
      },
      'leave',
      saved!.id,
    );

    return saved!;
  }

  /**
   * 調整假期餘額（正數 = 扣除，負數 = 歸還）
   * 可接受外部 manager 加入既有交易；無 manager 時自行開交易。
   */
  private async adjustBalance(
    employeeId: string,
    leaveTypeId: string,
    startDate: string,
    deltaDays: number,
    manager?: EntityManager,
  ): Promise<void> {
    const year = new Date(startDate).getFullYear();

    const doAdjust = async (em: EntityManager) => {
      const balance = await em
        .createQueryBuilder(LeaveBalance, 'lb')
        .setLock('pessimistic_write')
        .where('lb.employeeId = :eid AND lb.leaveTypeId = :ltid AND lb.year = :year', {
          eid: employeeId,
          ltid: leaveTypeId,
          year,
        })
        .getOne();

      if (balance) {
        balance.usedDays = Math.max(0, Number(balance.usedDays) + deltaDays);
        await em.save(balance);
      }
    };

    if (manager) {
      await doAdjust(manager);
    } else {
      await this.dataSource.transaction(doAdjust);
    }
  }

  /**
   * 發送核准通知給申請人與相關人員
   */
  private async notifyApproved(req: LeaveRequest, needsApproval: boolean): Promise<void> {
    const flow = await this.flowResolver.resolve(
      (await this.employeeRepo.findOne({
        where: { id: req.employeeId },
        relations: ['department'],
      })) as Employee,
      'leave',
      { leaveDays: 0, needsApproval },
    );

    await this.notificationsService.sendToMany(
      flow.notifyOnComplete,
      {
        type: 'approved',
        requestType: 'leave',
        applicantName: '',
        summary: `${req.startDate}~${req.endDate}`,
      },
      'leave',
      req.id,
    );
  }
}
