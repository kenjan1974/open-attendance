import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LeaveBalance } from '../leaves/entities/leave-balance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveType } from '../leaves/entities/leave-type.entity';
import { LeaveSeniorityRule } from '../leaves/entities/leave-seniority-rule.entity';
import { QueryLeaveBalancesDto } from './dto/query-leave-balances.dto';
import { UpdateLeaveBalanceDto } from './dto/update-leave-balance.dto';

export interface GenerateAnnualDetail {
  employeeId: string;
  empNo: string;
  employeeName: string;
  hireDate: string;
  seniorityMonths: number;
  daysEntitled: number;
}

export interface GenerateAnnualResult {
  year: number;
  generated: number;
  details: GenerateAnnualDetail[];
}

@Injectable()
export class LeaveBalancesService {
  constructor(
    @InjectRepository(LeaveBalance) private readonly balanceRepo: Repository<LeaveBalance>,
    @InjectRepository(Employee) private readonly empRepo: Repository<Employee>,
    @InjectRepository(LeaveType) private readonly leaveTypeRepo: Repository<LeaveType>,
    @InjectRepository(LeaveSeniorityRule)
    private readonly seniorityRepo: Repository<LeaveSeniorityRule>,
  ) {}

  async findAll(query: QueryLeaveBalancesDto): Promise<LeaveBalance[]> {
    const qb = this.balanceRepo
      .createQueryBuilder('lb')
      .leftJoinAndSelect('lb.employee', 'e')
      .leftJoinAndSelect('lb.leaveType', 'lt')
      .where('lb.year = :year', { year: query.year });

    if (query.employeeId)
      qb.andWhere('lb.employeeId = :employeeId', { employeeId: query.employeeId });
    if (query.leaveTypeId)
      qb.andWhere('lb.leaveTypeId = :leaveTypeId', { leaveTypeId: query.leaveTypeId });

    return qb.orderBy('e.name', 'ASC').addOrderBy('lt.name', 'ASC').getMany();
  }

  async findByEmployee(employeeId: string, year: number): Promise<LeaveBalance[]> {
    return this.balanceRepo
      .createQueryBuilder('lb')
      .leftJoinAndSelect('lb.leaveType', 'lt')
      .where('lb.employeeId = :employeeId', { employeeId })
      .andWhere('lb.year = :year', { year })
      .orderBy('lt.name', 'ASC')
      .getMany();
  }

  async update(id: string, dto: UpdateLeaveBalanceDto): Promise<LeaveBalance> {
    const balance = await this.balanceRepo.findOne({
      where: { id },
      relations: ['employee', 'leaveType'],
    });
    if (!balance) throw new NotFoundException('假期額度不存在');

    // 特休假別最多 30 天（勞基法規定）
    if (balance.leaveType?.code === 'annual_leave' && dto.totalDays > 30) {
      throw new BadRequestException('特休最多 30 天（勞基法規定）');
    }

    balance.totalDays = dto.totalDays;
    return this.balanceRepo.save(balance);
  }

  async initialize(year: number): Promise<{ initialized: number }> {
    const annualLeaveType = await this.leaveTypeRepo.findOne({ where: { name: '特休' } });
    if (!annualLeaveType) throw new NotFoundException('找不到特休假別');

    const [employees, rules] = await Promise.all([
      this.empRepo.find({ where: { status: 'active' } }),
      this.seniorityRepo.find({ order: { seniorityMonthsFrom: 'ASC' } }),
    ]);
    const now = new Date();
    const values = employees.map((emp) => {
      const hireDate = new Date(emp.hireDate);
      const months =
        (now.getFullYear() - hireDate.getFullYear()) * 12 + (now.getMonth() - hireDate.getMonth());
      const rule = this.findRuleForMonths(rules, months);

      const daysEntitled = rule ? Number(rule.daysEntitled) : 0;
      return {
        employeeId: emp.id,
        leaveTypeId: annualLeaveType.id,
        year,
        totalDays: daysEntitled,
        usedDays: 0,
      };
    });

    if (values.length > 0) {
      await this.balanceRepo
        .createQueryBuilder()
        .insert()
        .into(LeaveBalance)
        .values(values)
        .orUpdate(['total_days'], ['employee_id', 'leave_type_id', 'year'])
        .execute();
    }

    return { initialized: employees.length };
  }

  /**
   * 年底預先生成下一年度特休額度。
   *
   * 以「目標年度 1 月 1 日」為年資基準日，依勞基法從優原則計算每位
   * 在職員工屆時的年資月數，對應年資特休規則後批次 upsert 假期額度。
   *
   * 從優原則：若基準日當月尚未到達到職週年日（即月份整除但日數不足），
   * 不扣除不足的天數，直接以整月計算，對員工有利。
   * 範例：到職日 2021-01-15，基準日 2024-01-01
   *   → 標準：35 個月（Jan 1 < Jan 15，不滿 36 個月）
   *   → 從優：36 個月（進位，適用 36-60 月規則）
   */
  async generateAnnual(year: number): Promise<GenerateAnnualResult> {
    const annualLeaveType = await this.leaveTypeRepo.findOne({ where: { name: '特休' } });
    if (!annualLeaveType) throw new NotFoundException('找不到特休假別');

    const [employees, rules] = await Promise.all([
      this.empRepo.find({ where: { status: 'active' } }),
      this.seniorityRepo.find({ order: { seniorityMonthsFrom: 'ASC' } }),
    ]);
    // 基準日：目標年度 1 月 1 日
    const refDate = new Date(`${year}-01-01`);
    const details: GenerateAnnualDetail[] = [];
    const values = employees.map((emp) => {
      const months = this.calcSeniorityMonths(emp.hireDate, refDate);
      const rule = this.findRuleForMonths(rules, months);

      const daysEntitled = rule ? Number(rule.daysEntitled) : 0;

      details.push({
        employeeId: emp.id,
        empNo: emp.empNo,
        employeeName: emp.name,
        hireDate: emp.hireDate,
        seniorityMonths: months,
        daysEntitled,
      });
      return {
        employeeId: emp.id,
        leaveTypeId: annualLeaveType.id,
        year,
        totalDays: daysEntitled,
        usedDays: 0,
      };
    });

    if (values.length > 0) {
      await this.balanceRepo
        .createQueryBuilder()
        .insert()
        .into(LeaveBalance)
        .values(values)
        .orUpdate(['total_days'], ['employee_id', 'leave_type_id', 'year'])
        .execute();
    }

    return { year, generated: employees.length, details };
  }

  private findRuleForMonths(
    rules: LeaveSeniorityRule[],
    months: number,
  ): LeaveSeniorityRule | undefined {
    return rules.find(
      (rule) =>
        rule.seniorityMonthsFrom <= months &&
        (rule.seniorityMonthsTo == null || rule.seniorityMonthsTo > months),
    );
  }

  /**
   * 從優原則計算到「基準日」的年資月數。
   *
   * 台灣勞基法年資以「月」為單位，當月未到達週年日時：
   * - 標準做法：該月不計（-1）
   * - 從優做法：該月仍計入（對員工有利）
   */
  private calcSeniorityMonths(hireDateStr: string, refDate: Date): number {
    const hire = new Date(hireDateStr);
    const yearDiff = refDate.getFullYear() - hire.getFullYear();
    const monthDiff = refDate.getMonth() - hire.getMonth();
    const total = yearDiff * 12 + monthDiff;

    // 從優原則：若基準日的日期 < 到職日的日期（尚未到本月週年日），
    // 標準計算須 -1，但從優不扣，視為已滿月。
    // dayDiff >= 0 表示已到或超過週年日，total 本身即正確，無需調整。
    // 此處刻意不對 dayDiff < 0 做任何處理，即從優不扣。

    return Math.max(0, total);
  }
}
