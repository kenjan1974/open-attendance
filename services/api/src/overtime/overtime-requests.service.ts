import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { OvertimeRequest } from './entities/overtime-request.entity';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalFlowResolver } from '../approval/approval-flow.resolver';
import { ApprovalService } from '../approval/approval.service';
import { assertCanReadApprovalRequest } from '../approval/request-access.util';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateOvertimeRequestDto } from './dto/create-overtime-request.dto';
import { QueryOvertimeRequestDto } from './dto/query-overtime-request.dto';

@Injectable()
export class OvertimeRequestsService {
  constructor(
    @InjectRepository(OvertimeRequest)
    private readonly repo: Repository<OvertimeRequest>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly flowResolver: ApprovalFlowResolver,
    private readonly approvalService: ApprovalService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateOvertimeRequestDto, applicant: Employee): Promise<OvertimeRequest> {
    // 日期驗證：必須是未來（最晚前一天申請）
    const today = new Date().toISOString().slice(0, 10);
    if (dto.date <= today) {
      throw new BadRequestException('加班日期必須是未來日期（最晚前一天申請）');
    }

    // 只接受 weekend / holiday / typhoon
    if (!['weekend', 'holiday', 'typhoon'].includes(dto.overtimeType)) {
      throw new BadRequestException('加班類型只允許 weekend、holiday、typhoon');
    }

    const fullApplicant = await this.employeeRepo.findOne({
      where: { id: applicant.id },
      relations: ['department'],
    });
    if (!fullApplicant) throw new BadRequestException('員工不存在');

    const flow = await this.flowResolver.resolve(fullApplicant, 'overtime');

    const request = this.repo.create({
      employeeId: applicant.id,
      date: dto.date,
      startTime: dto.startTime,
      endTime: dto.endTime,
      hours: dto.hours,
      overtimeType: dto.overtimeType,
      reason: dto.reason ?? null,
      overallStatus: flow.steps.length === 0 ? 'approved' : 'pending',
      step1ApproverId: flow.steps[0]?.approverId ?? null,
      step1Status: flow.steps.length > 0 ? 'pending' : null,
      step2ApproverId: flow.steps[1]?.approverId ?? null,
      step2Status: null,
    });

    const saved = await this.repo.save(request);

    if (flow.steps.length > 0) {
      await this.notificationsService.sendToMany(
        [flow.steps[0].approverId],
        {
          type: 'approval_request',
          requestType: 'overtime',
          applicantName: fullApplicant.name,
          summary: `${dto.overtimeType} 加班 ${dto.date} ${dto.startTime}~${dto.endTime} (${dto.hours}h)`,
        },
        'overtime',
        saved.id,
      );
    }

    return saved;
  }

  async findAll(query: QueryOvertimeRequestDto, currentUser: Employee) {
    const qb = this.repo.createQueryBuilder('ot').leftJoinAndSelect('ot.employee', 'emp');

    if (currentUser.role === 2) {
      qb.andWhere('ot.employeeId = :uid', { uid: currentUser.id });
    }

    if (query.status) qb.andWhere('ot.overallStatus = :status', { status: query.status });
    if (query.employeeId) qb.andWhere('ot.employeeId = :eid', { eid: query.employeeId });
    if (query.startDate) qb.andWhere('ot.date >= :sd', { sd: query.startDate });
    if (query.endDate) qb.andWhere('ot.date <= :ed', { ed: query.endDate });

    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    qb.skip((page - 1) * limit).take(limit);
    qb.orderBy('ot.createdAt', 'DESC');

    const [rawData, total] = await qb.getManyAndCount();
    const idSeen = new Set<string>();
    const contentSeen = new Set<string>();
    const data = rawData.filter((item) => {
      if (idSeen.has(item.id)) return false;
      idSeen.add(item.id);
      const key = `${item.employeeId}|${item.date}|${item.startTime}|${item.endTime}`;
      if (contentSeen.has(key)) return false;
      contentSeen.add(key);
      return true;
    });
    return { data, meta: { total, page, limit } };
  }

  private async loadOne(id: string): Promise<OvertimeRequest> {
    const req = await this.repo.findOne({
      where: { id },
      relations: ['employee', 'step1Approver', 'step2Approver'],
    });
    if (!req) throw new NotFoundException('加班單不存在');
    return req;
  }

  async findOne(id: string, currentUser: Employee): Promise<OvertimeRequest> {
    const req = await this.loadOne(id);
    assertCanReadApprovalRequest(req, currentUser);
    return req;
  }

  async cancel(id: string, currentUser: Employee): Promise<OvertimeRequest> {
    const req = await this.loadOne(id);
    if (req.employeeId !== currentUser.id) throw new ForbiddenException('只能撤銷自己的加班單');
    if (req.overallStatus !== 'pending') throw new BadRequestException('只能撤銷待審核的加班單');

    req.overallStatus = 'cancelled';
    const saved = await this.repo.save(req);

    const pendingApproverId =
      req.step1Status === 'pending' ? req.step1ApproverId : req.step2ApproverId;
    if (pendingApproverId) {
      await this.notificationsService.sendToMany(
        [pendingApproverId],
        {
          type: 'cancelled',
          requestType: 'overtime',
          applicantName: currentUser.name,
          summary: `${req.date}`,
        },
        'overtime',
        saved.id,
      );
    }

    return saved;
  }

  async approve(id: string, currentUser: Employee, note?: string): Promise<OvertimeRequest> {
    let req = await this.findOne(id, currentUser);
    req = await this.approvalService.processApproval(
      req,
      currentUser.id,
      'approve',
      note,
      currentUser.role,
    );

    let saved: OvertimeRequest;
    await this.dataSource.transaction(async (manager) => {
      saved = await manager.save(OvertimeRequest, req);
    });

    // 通知在交易提交後發送
    if (saved!.overallStatus === 'approved') {
      await this.notificationsService.sendToMany(
        [saved!.employeeId],
        {
          type: 'approved',
          requestType: 'overtime',
          applicantName: '',
          summary: `${saved!.date} ${saved!.startTime}~${saved!.endTime}`,
        },
        'overtime',
        saved!.id,
      );
    } else if (saved!.step2ApproverId && saved!.step2Status === 'pending') {
      const applicant = await this.employeeRepo.findOne({ where: { id: saved!.employeeId } });
      await this.notificationsService.sendToMany(
        [saved!.step2ApproverId],
        {
          type: 'approval_request',
          requestType: 'overtime',
          applicantName: applicant?.name ?? '',
          summary: `${saved!.date}`,
        },
        'overtime',
        saved!.id,
      );
    }

    return saved!;
  }

  async reject(id: string, currentUser: Employee, note?: string): Promise<OvertimeRequest> {
    let req = await this.findOne(id, currentUser);
    req = await this.approvalService.processApproval(
      req,
      currentUser.id,
      'reject',
      note,
      currentUser.role,
    );

    let saved: OvertimeRequest;
    await this.dataSource.transaction(async (manager) => {
      saved = await manager.save(OvertimeRequest, req);
    });

    await this.notificationsService.sendToMany(
      [saved!.employeeId],
      { type: 'rejected', requestType: 'overtime', applicantName: '', summary: `${saved!.date}` },
      'overtime',
      saved!.id,
    );

    return saved!;
  }
}
