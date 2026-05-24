import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { MakeupRequest } from '../makeup/entities/makeup-request.entity';
import { PagedResult } from '../common/interceptors/response.interceptor';
import { DeputyResolver } from './deputy.resolver';
import {
  ApprovalHistoryApplicant,
  ApprovalHistoryItem,
  PendingApprovalItem,
  RequestType,
} from './interfaces/approval-flow.interface';
import {
  QueryApprovalHistoryApplicantsDto,
  QueryApprovalHistoryDto,
} from './dto/query-approval-history.dto';

type ApprovalHistoryRow = {
  id: string;
  requestType: RequestType;
  employeeId: string;
  employeeName: string | null;
  currentStep: number | string;
  approvalStatus: 'approved' | 'rejected';
  actedAt: Date | string;
  createdAt: Date | string;
  summary: string | null;
};

type CountRow = {
  total: number | string;
};

type ApprovalHistoryApplicantRow = {
  id: string;
  employeeNo: string | null;
  name: string | null;
};

@Injectable()
export class ApprovalService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly deputyResolver: DeputyResolver,
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepo: Repository<LeaveRequest>,
    @InjectRepository(OvertimeRequest)
    private readonly overtimeRequestRepo: Repository<OvertimeRequest>,
    @InjectRepository(MakeupRequest)
    private readonly makeupRequestRepo: Repository<MakeupRequest>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
  ) {}

  /**
   * 通用簽核：approve or reject
   * 回傳更新後的 entity
   * @param userRole 簽核人角色（1=admin, 99=boss 可跳過指定人驗證）
   */
  async processApproval<T extends LeaveRequest | OvertimeRequest | MakeupRequest>(
    entity: T,
    currentUserId: string,
    action: 'approve' | 'reject',
    note?: string,
    userRole = 2,
  ): Promise<T> {
    const currentStep = this.getCurrentStep(entity);
    if (!currentStep) {
      throw new BadRequestException('此申請單無待簽核步驟');
    }

    const isAdmin = userRole === 1 || userRole === 99;
    if (!isAdmin) {
      // 一般使用者需驗證是否為指定簽核人或代理人
      const stepApproverField = currentStep === 1 ? 'step1ApproverId' : 'step2ApproverId';
      const originalApproverId = entity[stepApproverField] as string;
      const actualApproverId = await this.deputyResolver.resolveActualApprover(originalApproverId);

      if (currentUserId !== originalApproverId && currentUserId !== actualApproverId) {
        throw new ForbiddenException('您不是此步驟的簽核人（或代理人）');
      }
    }

    const now = new Date();

    if (currentStep === 1) {
      entity.step1Status = action === 'approve' ? 'approved' : 'rejected';
      entity.step1At = now;
      entity.step1Note = note ?? null;
    } else {
      entity.step2Status = action === 'approve' ? 'approved' : 'rejected';
      entity.step2At = now;
      entity.step2Note = note ?? null;
    }

    if (action === 'reject') {
      entity.overallStatus = 'rejected';
    } else if (action === 'approve') {
      const hasStep2 = !!entity.step2ApproverId;
      if (currentStep === 1 && hasStep2) {
        // 進入第二步
        entity.step2Status = 'pending';
      } else {
        // 最終核准
        entity.overallStatus = 'approved';
      }
    }

    return entity;
  }

  /**
   * 判定當前待簽核步驟
   */
  getCurrentStep(entity: {
    step1Status: string | null;
    step2Status: string | null;
    step2ApproverId: string | null;
    overallStatus: string;
  }): 1 | 2 | null {
    if (entity.overallStatus !== 'pending') return null;
    if (entity.step1Status === 'pending') return 1;
    if (
      entity.step1Status === 'approved' &&
      entity.step2ApproverId &&
      entity.step2Status === 'pending'
    )
      return 2;
    return null;
  }

  /**
   * 取得當前使用者的待簽核項目（跨三種單）
   */
  async getPendingApprovals(userId: string): Promise<PendingApprovalItem[]> {
    const approverIds = await this.getActingApproverIds(userId);
    const items: PendingApprovalItem[] = [];

    // 請假單
    const leaveRequests = await this.leaveRequestRepo
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.employee', 'emp')
      .leftJoinAndSelect('lr.leaveType', 'lt')
      .where('lr.overallStatus = :status', { status: 'pending' })
      .andWhere(
        '((lr.step1Status = :pending AND lr.step1ApproverId IN (:...approverIds)) OR (lr.step1Status = :approved AND lr.step2Status = :pending AND lr.step2ApproverId IN (:...approverIds)))',
        { pending: 'pending', approved: 'approved', approverIds },
      )
      .getMany();

    for (const lr of leaveRequests) {
      const step = lr.step1Status === 'pending' ? 1 : 2;
      items.push({
        id: lr.id,
        requestType: 'leave',
        employeeId: lr.employeeId,
        employeeName: lr.employee?.name ?? '',
        currentStep: step,
        createdAt: lr.createdAt,
        summary: `${lr.leaveType?.name ?? '請假'} ${lr.startDate}~${lr.endDate}`,
      });
    }

    // 加班單
    const overtimeRequests = await this.overtimeRequestRepo
      .createQueryBuilder('or')
      .leftJoinAndSelect('or.employee', 'emp')
      .where('or.overallStatus = :status', { status: 'pending' })
      .andWhere(
        '((or.step1Status = :pending AND or.step1ApproverId IN (:...approverIds)) OR (or.step1Status = :approved AND or.step2Status = :pending AND or.step2ApproverId IN (:...approverIds)))',
        { pending: 'pending', approved: 'approved', approverIds },
      )
      .getMany();

    for (const ot of overtimeRequests) {
      const step = ot.step1Status === 'pending' ? 1 : 2;
      items.push({
        id: ot.id,
        requestType: 'overtime',
        employeeId: ot.employeeId,
        employeeName: ot.employee?.name ?? '',
        currentStep: step,
        createdAt: ot.createdAt,
        summary: `${ot.overtimeType} 加班 ${ot.date} ${ot.startTime}~${ot.endTime}`,
      });
    }

    // 補卡單
    const makeupRequests = await this.makeupRequestRepo
      .createQueryBuilder('mr')
      .leftJoinAndSelect('mr.employee', 'emp')
      .where('mr.overallStatus = :status', { status: 'pending' })
      .andWhere(
        '((mr.step1Status = :pending AND mr.step1ApproverId IN (:...approverIds)) OR (mr.step1Status = :approved AND mr.step2Status = :pending AND mr.step2ApproverId IN (:...approverIds)))',
        { pending: 'pending', approved: 'approved', approverIds },
      )
      .getMany();

    for (const mr of makeupRequests) {
      const step = mr.step1Status === 'pending' ? 1 : 2;
      items.push({
        id: mr.id,
        requestType: 'makeup',
        employeeId: mr.employeeId,
        employeeName: mr.employee?.name ?? '',
        currentStep: step,
        createdAt: mr.createdAt,
        summary: `補${mr.type === 'clock_in' ? '上班' : '下班'}卡 ${mr.date} ${mr.makeupTime}`,
      });
    }

    // 按建立時間排序
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return items;
  }

  /**
   * 取得全系統所有待簽核項目（admin / boss 專用）
   */
  async getAllPendingApprovals(): Promise<PendingApprovalItem[]> {
    const items: PendingApprovalItem[] = [];

    const leaveRequests = await this.leaveRequestRepo
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.employee', 'emp')
      .leftJoinAndSelect('lr.leaveType', 'lt')
      .leftJoinAndSelect('lr.step1Approver', 'a1')
      .where('lr.overallStatus = :status', { status: 'pending' })
      .andWhere(
        '(lr.step1Status = :pending OR (lr.step1Status = :approved AND lr.step2Status = :pending))',
        { pending: 'pending', approved: 'approved' },
      )
      .getMany();

    for (const lr of leaveRequests) {
      const step = lr.step1Status === 'pending' ? 1 : 2;
      items.push({
        id: lr.id,
        requestType: 'leave',
        employeeId: lr.employeeId,
        employeeName: lr.employee?.name ?? '',
        currentStep: step,
        createdAt: lr.createdAt,
        summary: `${lr.leaveType?.name ?? '請假'} ${lr.startDate}~${lr.endDate}`,
      });
    }

    const overtimeRequests = await this.overtimeRequestRepo
      .createQueryBuilder('or')
      .leftJoinAndSelect('or.employee', 'emp')
      .where('or.overallStatus = :status', { status: 'pending' })
      .andWhere(
        '(or.step1Status = :pending OR (or.step1Status = :approved AND or.step2Status = :pending))',
        { pending: 'pending', approved: 'approved' },
      )
      .getMany();

    for (const ot of overtimeRequests) {
      const step = ot.step1Status === 'pending' ? 1 : 2;
      items.push({
        id: ot.id,
        requestType: 'overtime',
        employeeId: ot.employeeId,
        employeeName: ot.employee?.name ?? '',
        currentStep: step,
        createdAt: ot.createdAt,
        summary: `${ot.overtimeType} 加班 ${ot.date} ${ot.startTime}~${ot.endTime}`,
      });
    }

    const makeupRequests = await this.makeupRequestRepo
      .createQueryBuilder('mr')
      .leftJoinAndSelect('mr.employee', 'emp')
      .where('mr.overallStatus = :status', { status: 'pending' })
      .andWhere(
        '(mr.step1Status = :pending OR (mr.step1Status = :approved AND mr.step2Status = :pending))',
        { pending: 'pending', approved: 'approved' },
      )
      .getMany();

    for (const mr of makeupRequests) {
      const step = mr.step1Status === 'pending' ? 1 : 2;
      items.push({
        id: mr.id,
        requestType: 'makeup',
        employeeId: mr.employeeId,
        employeeName: mr.employee?.name ?? '',
        currentStep: step,
        createdAt: mr.createdAt,
        summary: `補${mr.type === 'clock_in' ? '上班' : '下班'}卡 ${mr.date} ${mr.makeupTime}`,
      });
    }

    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return items;
  }

  private async getActingApproverIds(userId: string): Promise<string[]> {
    const actingIds = new Set<string>([userId]);
    const delegatedApprovers = await this.employeeRepo.find({
      where: { deputyId: userId, status: 'active' },
      select: ['id'],
    });

    for (const approver of delegatedApprovers) {
      const actualApproverId = await this.deputyResolver.resolveActualApprover(approver.id);
      if (actualApproverId === userId) {
        actingIds.add(approver.id);
      }
    }

    return [...actingIds];
  }

  /**
   * 取得已簽核歷史
   */
  async getApprovalHistory(
    userId: string,
    query: QueryApprovalHistoryDto = {},
  ): Promise<PagedResult<ApprovalHistoryItem>> {
    const resolved = this.resolveHistoryQuery(query);
    const { unionSql, params } = this.buildApprovalHistoryUnionSql({
      userId,
      year: resolved.year,
      requestType: resolved.requestType,
      applicantId: resolved.applicantId,
    });
    const offset = (resolved.page - 1) * resolved.limit;
    const limitParam = this.addSqlParam(params, resolved.limit);
    const offsetParam = this.addSqlParam(params, offset);

    const dataSql = `
      WITH history AS (
        ${unionSql}
      )
      SELECT
        id,
        request_type AS "requestType",
        employee_id AS "employeeId",
        employee_name AS "employeeName",
        current_step AS "currentStep",
        approval_status AS "approvalStatus",
        acted_at AS "actedAt",
        created_at AS "createdAt",
        summary
      FROM history
      ORDER BY acted_at DESC, id DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}
    `;
    const countSql = `
      WITH history AS (
        ${unionSql}
      )
      SELECT COUNT(*)::int AS total
      FROM history
    `;

    const [rows, countRows] = await Promise.all([
      this.dataSource.query<ApprovalHistoryRow[]>(dataSql, params),
      this.dataSource.query<CountRow[]>(countSql, params.slice(0, params.length - 2)),
    ]);
    const total = Number(countRows[0]?.total ?? 0);

    return {
      data: rows.map((row) => this.mapApprovalHistoryRow(row)),
      meta: {
        total,
        page: resolved.page,
        limit: resolved.limit,
      },
    };
  }

  /**
   * 取得已簽核申請人篩選候選
   */
  async getApprovalHistoryApplicants(
    userId: string,
    query: QueryApprovalHistoryApplicantsDto = {},
  ): Promise<ApprovalHistoryApplicant[]> {
    const resolved = this.resolveHistoryApplicantQuery(query);
    const { unionSql, params } = this.buildApprovalHistoryUnionSql({
      userId,
      year: resolved.year,
      requestType: resolved.requestType,
    });

    const sql = `
      WITH history AS (
        ${unionSql}
      )
      SELECT
        employee_id AS id,
        MAX(employee_no) AS "employeeNo",
        MAX(employee_name) AS name
      FROM history
      GROUP BY employee_id
      ORDER BY MAX(employee_name) ASC, employee_id ASC
    `;
    const rows = await this.dataSource.query<ApprovalHistoryApplicantRow[]>(sql, params);

    return rows.map((row) => ({
      id: row.id,
      employeeNo: row.employeeNo ?? '',
      name: row.name ?? '',
    }));
  }

  private resolveHistoryQuery(
    query: QueryApprovalHistoryDto,
  ): Required<Pick<QueryApprovalHistoryDto, 'year' | 'page' | 'limit'>> &
    Pick<QueryApprovalHistoryDto, 'requestType' | 'applicantId'> {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);

    return {
      year: query.year ?? this.getCurrentTaipeiYear(),
      requestType: query.requestType,
      applicantId: query.applicantId,
      page,
      limit,
    };
  }

  private resolveHistoryApplicantQuery(
    query: QueryApprovalHistoryApplicantsDto,
  ): Required<Pick<QueryApprovalHistoryApplicantsDto, 'year'>> &
    Pick<QueryApprovalHistoryApplicantsDto, 'requestType'> {
    return {
      year: query.year ?? this.getCurrentTaipeiYear(),
      requestType: query.requestType,
    };
  }

  private buildApprovalHistoryUnionSql({
    userId,
    year,
    requestType,
    applicantId,
  }: {
    userId: string;
    year: number;
    requestType?: RequestType;
    applicantId?: string;
  }): { unionSql: string; params: unknown[] } {
    const params: unknown[] = [];
    const userParam = this.addSqlParam(params, userId);
    const startParam = this.addSqlParam(params, `${year}-01-01T00:00:00+08:00`);
    const endParam = this.addSqlParam(params, `${year + 1}-01-01T00:00:00+08:00`);
    const applicantParam = applicantId ? this.addSqlParam(params, applicantId) : null;
    const requestTypes: RequestType[] = requestType
      ? [requestType]
      : ['leave', 'overtime', 'makeup'];
    const parts: string[] = [];

    if (requestTypes.includes('leave')) {
      parts.push(
        this.buildLeaveHistoryStepSql(1, userParam, startParam, endParam, applicantParam),
        this.buildLeaveHistoryStepSql(2, userParam, startParam, endParam, applicantParam),
      );
    }
    if (requestTypes.includes('overtime')) {
      parts.push(
        this.buildOvertimeHistoryStepSql(1, userParam, startParam, endParam, applicantParam),
        this.buildOvertimeHistoryStepSql(2, userParam, startParam, endParam, applicantParam),
      );
    }
    if (requestTypes.includes('makeup')) {
      parts.push(
        this.buildMakeupHistoryStepSql(1, userParam, startParam, endParam, applicantParam),
        this.buildMakeupHistoryStepSql(2, userParam, startParam, endParam, applicantParam),
      );
    }

    return { unionSql: parts.join('\nUNION ALL\n'), params };
  }

  private buildLeaveHistoryStepSql(
    step: 1 | 2,
    userParam: string,
    startParam: string,
    endParam: string,
    applicantParam: string | null,
  ): string {
    const applicantClause = applicantParam ? `AND lr.employee_id = ${applicantParam}::uuid` : '';

    return `
      SELECT
        lr.id::text AS id,
        'leave' AS request_type,
        lr.employee_id::text AS employee_id,
        emp.name AS employee_name,
        emp.emp_no AS employee_no,
        ${step} AS current_step,
        lr.step${step}_status AS approval_status,
        lr.step${step}_at AS acted_at,
        lr.created_at AS created_at,
        COALESCE(lt.name, '請假') || ' ' || lr.start_date::text || '~' || lr.end_date::text AS summary
      FROM leave_requests lr
      JOIN employees emp ON emp.id = lr.employee_id
      LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
      WHERE lr.step${step}_approver_id = ${userParam}::uuid
        AND lr.step${step}_status IN ('approved', 'rejected')
        AND lr.step${step}_at >= ${startParam}::timestamptz
        AND lr.step${step}_at < ${endParam}::timestamptz
        ${applicantClause}
    `;
  }

  private buildOvertimeHistoryStepSql(
    step: 1 | 2,
    userParam: string,
    startParam: string,
    endParam: string,
    applicantParam: string | null,
  ): string {
    const applicantClause = applicantParam ? `AND ot.employee_id = ${applicantParam}::uuid` : '';

    return `
      SELECT
        ot.id::text AS id,
        'overtime' AS request_type,
        ot.employee_id::text AS employee_id,
        emp.name AS employee_name,
        emp.emp_no AS employee_no,
        ${step} AS current_step,
        ot.step${step}_status AS approval_status,
        ot.step${step}_at AS acted_at,
        ot.created_at AS created_at,
        ot.overtime_type || ' 加班 ' || ot.date::text || ' ' || ot.start_time::text || '~' || ot.end_time::text AS summary
      FROM overtime_requests ot
      JOIN employees emp ON emp.id = ot.employee_id
      WHERE ot.step${step}_approver_id = ${userParam}::uuid
        AND ot.step${step}_status IN ('approved', 'rejected')
        AND ot.step${step}_at >= ${startParam}::timestamptz
        AND ot.step${step}_at < ${endParam}::timestamptz
        ${applicantClause}
    `;
  }

  private buildMakeupHistoryStepSql(
    step: 1 | 2,
    userParam: string,
    startParam: string,
    endParam: string,
    applicantParam: string | null,
  ): string {
    const applicantClause = applicantParam ? `AND mr.employee_id = ${applicantParam}::uuid` : '';

    return `
      SELECT
        mr.id::text AS id,
        'makeup' AS request_type,
        mr.employee_id::text AS employee_id,
        emp.name AS employee_name,
        emp.emp_no AS employee_no,
        ${step} AS current_step,
        mr.step${step}_status AS approval_status,
        mr.step${step}_at AS acted_at,
        mr.created_at AS created_at,
        '補' || CASE WHEN mr.type = 'clock_in' THEN '上班' ELSE '下班' END || '卡 ' || mr.date::text || ' ' || mr.makeup_time::text AS summary
      FROM makeup_requests mr
      JOIN employees emp ON emp.id = mr.employee_id
      WHERE mr.step${step}_approver_id = ${userParam}::uuid
        AND mr.step${step}_status IN ('approved', 'rejected')
        AND mr.step${step}_at >= ${startParam}::timestamptz
        AND mr.step${step}_at < ${endParam}::timestamptz
        ${applicantClause}
    `;
  }

  private mapApprovalHistoryRow(row: ApprovalHistoryRow): ApprovalHistoryItem {
    return {
      id: row.id,
      requestType: row.requestType,
      employeeId: row.employeeId,
      employeeName: row.employeeName ?? '',
      currentStep: Number(row.currentStep) === 2 ? 2 : 1,
      approvalStatus: row.approvalStatus,
      actedAt: row.actedAt instanceof Date ? row.actedAt : new Date(row.actedAt),
      createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt),
      summary: row.summary ?? '',
    };
  }

  private addSqlParam(params: unknown[], value: unknown): string {
    params.push(value);
    return `$${params.length}`;
  }

  private getCurrentTaipeiYear(): number {
    return Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
      }).format(new Date()),
    );
  }
}
