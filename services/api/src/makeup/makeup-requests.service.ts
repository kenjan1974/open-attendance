import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager } from 'typeorm';
import { MakeupRequest } from './entities/makeup-request.entity';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalFlowResolver } from '../approval/approval-flow.resolver';
import { ApprovalService } from '../approval/approval.service';
import { assertCanReadApprovalRequest } from '../approval/request-access.util';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateMakeupRequestDto } from './dto/create-makeup-request.dto';
import { QueryMakeupRequestDto } from './dto/query-makeup-request.dto';

@Injectable()
export class MakeupRequestsService {
  constructor(
    @InjectRepository(MakeupRequest)
    private readonly repo: Repository<MakeupRequest>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly flowResolver: ApprovalFlowResolver,
    private readonly approvalService: ApprovalService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateMakeupRequestDto, applicant: Employee): Promise<MakeupRequest> {
    // 補卡時段限制（2026-04 新規則）：上班卡 08:30/14:00；下班卡 12:30/18:00
    const allowedTimes = dto.type === 'clock_in' ? ['08:30', '14:00'] : ['12:30', '18:00'];
    if (!allowedTimes.includes(dto.makeupTime)) {
      throw new BadRequestException(
        `補${dto.type === 'clock_in' ? '上班' : '下班'}卡時段僅可選 ${allowedTimes.join(' 或 ')}`,
      );
    }

    // 3 天內申請期限
    const today = new Date();
    const targetDate = new Date(dto.date);
    const diffDays = Math.floor((today.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 3) {
      throw new BadRequestException('補卡申請僅限 3 天內');
    }
    if (diffDays < 0) {
      throw new BadRequestException('不可為未來日期申請補卡');
    }

    // 當天打卡紀錄 < 2 筆才能申請（檢查 attendance）
    const attendance = await this.attendanceRepo.findOne({
      where: { employeeId: applicant.id, date: dto.date },
    });

    if (attendance) {
      if (dto.type === 'clock_in' && attendance.clockIn) {
        throw new BadRequestException('該日已有上班打卡紀錄');
      }
      if (dto.type === 'clock_out' && attendance.clockOut) {
        throw new BadRequestException('該日已有下班打卡紀錄');
      }
    }

    // 當天已核准+待審 ≤ 2 筆
    const existingCount = await this.repo.count({
      where: [
        { employeeId: applicant.id, date: dto.date, overallStatus: 'pending' },
        { employeeId: applicant.id, date: dto.date, overallStatus: 'approved' },
      ],
    });
    if (existingCount >= 2) {
      throw new BadRequestException('該日已有 2 筆補卡紀錄（含待審核）');
    }

    const fullApplicant = await this.employeeRepo.findOne({
      where: { id: applicant.id },
      relations: ['department'],
    });
    if (!fullApplicant) throw new BadRequestException('員工不存在');

    const flow = await this.flowResolver.resolve(fullApplicant, 'makeup');

    const request = this.repo.create({
      employeeId: applicant.id,
      date: dto.date,
      makeupTime: dto.makeupTime,
      type: dto.type,
      reason: dto.reason ?? null,
      overallStatus: flow.steps.length === 0 ? 'approved' : 'pending',
      step1ApproverId: flow.steps[0]?.approverId ?? null,
      step1Status: flow.steps.length > 0 ? 'pending' : null,
      step2ApproverId: flow.steps[1]?.approverId ?? null,
      step2Status: null,
    });

    let saved: MakeupRequest;
    await this.dataSource.transaction(async (manager) => {
      saved = await manager.save(MakeupRequest, request);
      // 免簽核 → 直接寫入 attendance（同一交易確保原子性）
      if (flow.steps.length === 0) {
        await this.onApproved(saved, manager);
      }
    });

    // 通知在交易提交後發送
    if (flow.steps.length > 0) {
      await this.notificationsService.sendToMany(
        [flow.steps[0].approverId],
        {
          type: 'approval_request',
          requestType: 'makeup',
          applicantName: fullApplicant.name,
          summary: `補${dto.type === 'clock_in' ? '上班' : '下班'}卡 ${dto.date} ${dto.makeupTime}`,
        },
        'makeup',
        saved!.id,
      );
    }

    return saved!;
  }

  async findAll(query: QueryMakeupRequestDto, currentUser: Employee) {
    const qb = this.repo.createQueryBuilder('mr').leftJoinAndSelect('mr.employee', 'emp');

    if (currentUser.role === 2) {
      qb.andWhere('mr.employeeId = :uid', { uid: currentUser.id });
    }

    if (query.status) qb.andWhere('mr.overallStatus = :status', { status: query.status });
    if (query.employeeId) qb.andWhere('mr.employeeId = :eid', { eid: query.employeeId });
    if (query.startDate) qb.andWhere('mr.date >= :sd', { sd: query.startDate });
    if (query.endDate) qb.andWhere('mr.date <= :ed', { ed: query.endDate });

    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    qb.skip((page - 1) * limit).take(limit);
    qb.orderBy('mr.createdAt', 'DESC');

    const [rawData, total] = await qb.getManyAndCount();
    const idSeen = new Set<string>();
    const contentSeen = new Set<string>();
    const data = rawData.filter((item) => {
      if (idSeen.has(item.id)) return false;
      idSeen.add(item.id);
      const key = `${item.employeeId}|${item.date}|${item.type}|${item.makeupTime}`;
      if (contentSeen.has(key)) return false;
      contentSeen.add(key);
      return true;
    });
    return { data, meta: { total, page, limit } };
  }

  private async loadOne(id: string): Promise<MakeupRequest> {
    const req = await this.repo.findOne({
      where: { id },
      relations: ['employee', 'step1Approver', 'step2Approver'],
    });
    if (!req) throw new NotFoundException('補卡單不存在');
    return req;
  }

  async findOne(id: string, currentUser: Employee): Promise<MakeupRequest> {
    const req = await this.loadOne(id);
    assertCanReadApprovalRequest(req, currentUser);
    return req;
  }

  async cancel(id: string, currentUser: Employee): Promise<MakeupRequest> {
    const req = await this.loadOne(id);
    if (req.employeeId !== currentUser.id) throw new ForbiddenException('只能撤銷自己的補卡單');
    if (req.overallStatus !== 'pending') throw new BadRequestException('只能撤銷待審核的補卡單');

    req.overallStatus = 'cancelled';
    const saved = await this.repo.save(req);

    const pendingApproverId =
      req.step1Status === 'pending' ? req.step1ApproverId : req.step2ApproverId;
    if (pendingApproverId) {
      await this.notificationsService.sendToMany(
        [pendingApproverId],
        {
          type: 'cancelled',
          requestType: 'makeup',
          applicantName: currentUser.name,
          summary: `${req.date}`,
        },
        'makeup',
        saved.id,
      );
    }

    return saved;
  }

  async approve(id: string, currentUser: Employee, note?: string): Promise<MakeupRequest> {
    let req = await this.findOne(id, currentUser);
    req = await this.approvalService.processApproval(
      req,
      currentUser.id,
      'approve',
      note,
      currentUser.role,
    );

    let saved: MakeupRequest;
    await this.dataSource.transaction(async (manager) => {
      saved = await manager.save(MakeupRequest, req);
      // 補卡核准 → 同一交易寫入 attendance，確保兩表原子性
      if (saved.overallStatus === 'approved') {
        await this.onApproved(saved, manager);
      }
    });

    // 通知在交易提交後發送
    if (saved!.overallStatus === 'approved') {
      await this.notificationsService.sendToMany(
        [saved!.employeeId],
        {
          type: 'approved',
          requestType: 'makeup',
          applicantName: '',
          summary: `補卡 ${saved!.date} ${saved!.makeupTime}`,
        },
        'makeup',
        saved!.id,
      );
    }

    return saved!;
  }

  async reject(id: string, currentUser: Employee, note?: string): Promise<MakeupRequest> {
    let req = await this.findOne(id, currentUser);
    req = await this.approvalService.processApproval(
      req,
      currentUser.id,
      'reject',
      note,
      currentUser.role,
    );
    const saved = await this.repo.save(req);

    await this.notificationsService.sendToMany(
      [saved.employeeId],
      { type: 'rejected', requestType: 'makeup', applicantName: '', summary: `${saved.date}` },
      'makeup',
      saved.id,
    );

    return saved;
  }

  /**
   * 核准後回調：寫入 attendance 表（必須在交易內執行）
   */
  private async onApproved(req: MakeupRequest, manager: EntityManager): Promise<void> {
    let attendance = await manager.findOne(Attendance, {
      where: { employeeId: req.employeeId, date: req.date },
    });

    // PG `date` 欄位可能回傳 Date 物件，`time` 欄位回傳 'HH:mm:ss'；統一轉成 'YYYY-MM-DDTHH:mm:ss'
    const dateStr =
      typeof req.date === 'string' ? req.date : new Date(req.date).toISOString().slice(0, 10);
    const [hh = '00', mm = '00', ss = '00'] = String(req.makeupTime).split(':');
    const timestamp = new Date(`${dateStr}T${hh}:${mm}:${ss}`);
    if (Number.isNaN(timestamp.getTime())) {
      throw new BadRequestException(
        `補卡時間解析失敗 (date=${String(req.date)}, time=${String(req.makeupTime)})`,
      );
    }

    if (!attendance) {
      attendance = manager.create(Attendance, {
        employeeId: req.employeeId,
        date: req.date,
        clockIn: req.type === 'clock_in' ? timestamp : null,
        clockOut: req.type === 'clock_out' ? timestamp : null,
        clockInMethod: req.type === 'clock_in' ? 'manual' : null,
        clockOutMethod: req.type === 'clock_out' ? 'manual' : null,
      });
    } else {
      if (req.type === 'clock_in') {
        attendance.clockIn = timestamp;
        attendance.clockInMethod = 'manual';
      } else {
        attendance.clockOut = timestamp;
        attendance.clockOutMethod = 'manual';
      }
    }

    await manager.save(Attendance, attendance);
  }
}
