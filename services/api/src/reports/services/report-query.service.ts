import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { Attendance } from '../../attendance/entities/attendance.entity';
import { isClockExempt } from '../../attendance/anomaly-detection.service';
import { normalizeTime } from '../../attendance/utils/attendance-time.util';
import { Department } from '../../departments/entities/department.entity';
import { Employee } from '../../employees/entities/employee.entity';
import { Shift } from '../../shifts/entities/shift.entity';
import { LeaveBalance } from '../../leaves/entities/leave-balance.entity';
import { LeaveRequest } from '../../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../../overtime/entities/overtime-request.entity';
import { WorkCalendarService } from '../../calendar/work-calendar.service';
import {
  AnnualStatsQueryDto,
  CustomRangeQueryDto,
  DailyOverviewQueryDto,
  MonthlyReportQueryDto,
} from '../dto/report-query.dto';
import {
  aggregateLeaveBreakdown,
  computeActualOvertimeHours,
  computeRecordStats,
  groupBy,
  monthRange,
  todayString,
} from '../utils/report-helpers.util';

@Injectable()
export class ReportQueryService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(Shift)
    private readonly shiftRepo: Repository<Shift>,
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepo: Repository<LeaveRequest>,
    @InjectRepository(OvertimeRequest)
    private readonly overtimeRequestRepo: Repository<OvertimeRequest>,
    @InjectRepository(LeaveBalance)
    private readonly leaveBalanceRepo: Repository<LeaveBalance>,
    @InjectRepository(Department)
    private readonly departmentRepo: Repository<Department>,
    private readonly workCalendar: WorkCalendarService,
  ) {}

  async getDailyOverview(query: DailyOverviewQueryDto) {
    const date = query.date ?? todayString();
    const year = parseInt(date.substring(0, 4), 10);

    const [employees, attendances, leavesOnDate, holidayMaps, defaultShift] = await Promise.all([
      this.employeeRepo.find({
        where: { status: 'active' },
        relations: ['department', 'shift'],
        order: { empNo: 'ASC' },
      }),
      this.attendanceRepo.find({ where: { date } }),
      this.findApprovedLeavesOverlapping(date, date),
      this.workCalendar.loadHolidayMaps(year),
      this.getDefaultShift(),
    ]);

    const attendanceMap = new Map(attendances.map((a) => [a.employeeId, a]));
    const leaveMap = new Set(leavesOnDate.map((l) => l.employeeId));
    const leavesByEmp = groupBy(leavesOnDate, (l) => l.employeeId);
    const isNonWork = this.workCalendar.isNonWorkDayWith(date, holidayMaps);

    const records = employees.map((emp) => {
      const att = attendanceMap.get(emp.id);
      const onLeave = leaveMap.has(emp.id);
      const exempt = isClockExempt(emp.role, emp.noClockRequired);
      const effectiveShift = emp.shift ?? defaultShift;

      let status: string;
      if (exempt) {
        status = 'exempt';
      } else if (onLeave && !att) {
        status = 'leave';
      } else if (!att || (!att.clockIn && !att.clockOut)) {
        status = 'not_clocked';
      } else {
        status = att.status ?? 'present';
      }

      let lateMinutes = 0;
      let earlyLeaveMinutes = 0;
      if (!exempt && att) {
        const empLeaves = leavesByEmp.get(emp.id) ?? [];
        ({ lateMinutes, earlyLeaveMinutes } = computeRecordStats(
          att,
          effectiveShift,
          empLeaves,
          isNonWork,
        ));
      }

      return {
        employeeId: emp.id,
        empNo: emp.empNo,
        name: emp.name,
        department: emp.department?.name ?? null,
        shift: emp.shift
          ? `${emp.shift.name} ${emp.shift.startTime ?? ''}-${emp.shift.endTime ?? ''}`.trim()
          : null,
        clockIn: att?.clockIn ?? null,
        clockOut: att?.clockOut ?? null,
        status,
        lateMinutes,
        earlyLeaveMinutes,
        method: att?.clockInMethod ?? null,
        isRemote: att?.isRemote ?? false,
        photoUrl: att?.photoUrl ?? null,
        clockOutPhotoUrl: att?.clockOutPhotoUrl ?? null,
        noClockRequired: exempt,
      };
    });

    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === 'present').length,
      late: records.filter((r) => r.status === 'late').length,
      earlyLeave: records.filter((r) => r.status === 'early_leave').length,
      absent: records.filter((r) => r.status === 'absent').length,
      leave: records.filter((r) => r.status === 'leave').length,
      notClockedIn: records.filter((r) => r.status === 'not_clocked').length,
      exempt: records.filter((r) => r.status === 'exempt').length,
    };

    return { date, summary, records };
  }

  async getMonthlyReport(query: MonthlyReportQueryDto) {
    const { year, month, departmentId } = query;
    const { startDate, endDate } = monthRange(year, month);

    const holidayMaps = await this.workCalendar.loadHolidayMaps(year);
    const workDays = this.workCalendar.countWorkDaysInRangeWith(startDate, endDate, holidayMaps);

    const empWhere: FindOptionsWhere<Employee> = { status: 'active' };
    if (departmentId) empWhere.departmentId = departmentId;

    const [employees, attendances, leaves, overtimes, defaultShift] = await Promise.all([
      this.employeeRepo.find({
        where: empWhere,
        relations: ['department', 'shift'],
        order: { empNo: 'ASC' },
      }),
      this.attendanceRepo.find({ where: { date: Between(startDate, endDate) } }),
      this.findApprovedLeavesOverlapping(startDate, endDate),
      this.overtimeRequestRepo.find({
        where: { overallStatus: 'approved', date: Between(startDate, endDate) },
      }),
      this.getDefaultShift(),
    ]);

    const approvedOTDates = new Set(overtimes.map((o) => `${o.employeeId}:${o.date}`));
    const attByEmp = groupBy(attendances, (a) => a.employeeId);
    const leavesByEmp = groupBy(leaves, (l) => l.employeeId);

    const records = employees.map((emp) => {
      const atts = attByEmp.get(emp.id) ?? [];
      const empLeaves = leavesByEmp.get(emp.id) ?? [];
      const exempt = isClockExempt(emp.role, emp.noClockRequired);
      const effectiveShift = emp.shift ?? defaultShift;

      const attendanceDays = exempt ? 0 : atts.filter((a) => a.clockIn).length;
      const absentDays = exempt ? 0 : atts.filter((a) => a.status === 'absent').length;
      const remoteDays = exempt ? 0 : atts.filter((a) => this.hasRemoteClock(a)).length;

      let lateTimes = 0;
      let lateMinutes = 0;
      let earlyLeaveTimes = 0;
      let earlyLeaveMinutes = 0;

      if (!exempt) {
        for (const att of atts) {
          const isNonWork = this.workCalendar.isNonWorkDayWith(att.date, holidayMaps);
          const stats = computeRecordStats(att, effectiveShift, empLeaves, isNonWork);
          if (stats.lateMinutes > 0) {
            lateTimes++;
            lateMinutes += stats.lateMinutes;
          }
          if (stats.earlyLeaveMinutes > 0) {
            earlyLeaveTimes++;
            earlyLeaveMinutes += stats.earlyLeaveMinutes;
          }
        }
      }

      const {
        weekday: otW,
        weekend: otWe,
        holiday: otH,
      } = exempt
        ? { weekday: 0, weekend: 0, holiday: 0 }
        : computeActualOvertimeHours(atts, approvedOTDates, holidayMaps, this.workCalendar);
      const overtimeHours = otW + otWe + otH;
      const totalMealAllowance = exempt ? 0 : atts.reduce((s, a) => s + (a.mealAllowance ?? 0), 0);

      const leaveHours = empLeaves.reduce((s, l) => s + Number(l.hours ?? 0), 0);
      const leaveBreakdown = aggregateLeaveBreakdown(empLeaves);

      return {
        employeeId: emp.id,
        empNo: emp.empNo,
        name: emp.name,
        department: emp.department?.name ?? null,
        shouldWorkDays: exempt ? 0 : workDays,
        attendanceDays,
        absentDays,
        lateTimes,
        lateMinutes,
        earlyLeaveTimes,
        earlyLeaveMinutes,
        remoteDays,
        overtimeHours: Math.round(overtimeHours * 10) / 10,
        totalMealAllowance,
        leaveHours,
        leaveBreakdown,
        noClockRequired: exempt,
      };
    });

    return { year, month, workDays, records };
  }

  async getAnnualStats(query: AnnualStatsQueryDto) {
    const { year } = query;
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;

    const balances = await this.leaveBalanceRepo.find({
      where: { year },
      relations: ['employee', 'leaveType'],
    });

    const annualLeaveBalances = balances.filter((b) => b.leaveType?.name === '特休');
    const totalAnnualDays = annualLeaveBalances.reduce((s, b) => s + Number(b.totalDays ?? 0), 0);
    const usedAnnualDays = annualLeaveBalances.reduce((s, b) => s + Number(b.usedDays ?? 0), 0);
    const annualLeaveUsageRate =
      totalAnnualDays > 0 ? Math.round((usedAnnualDays / totalAnnualDays) * 1000) / 10 : 0;

    const annualLeaveDetails = annualLeaveBalances.map((b) => ({
      employeeId: b.employeeId,
      empNo: b.employee?.empNo ?? '',
      name: b.employee?.name ?? '',
      totalDays: Number(b.totalDays),
      usedDays: Number(b.usedDays),
      remainingDays: Number(b.remainingDays),
      usageRate:
        Number(b.totalDays) > 0
          ? Math.round((Number(b.usedDays) / Number(b.totalDays)) * 1000) / 10
          : 0,
    }));

    const departments = await this.departmentRepo.find({ where: { isActive: true } });
    const employees = await this.employeeRepo.find({
      where: { status: 'active' },
      relations: ['department'],
    });
    const attendances = await this.attendanceRepo.find({
      where: { date: Between(startDate, endDate) },
    });

    const annualMaps = await this.workCalendar.loadHolidayMaps(year);
    const totalWorkDays = this.workCalendar.countWorkDaysInRangeWith(
      `${year}-01-01`,
      `${year}-12-31`,
      annualMaps,
    );

    const attByEmp = groupBy(attendances, (a) => a.employeeId);
    const empByDept = groupBy(employees, (e) => e.department?.name ?? '未分配');

    const departmentStats = departments.map((dept) => {
      const deptEmployees = empByDept.get(dept.name) ?? [];
      const countable = deptEmployees.filter((e) => !isClockExempt(e.role, e.noClockRequired));
      const shouldAttend = countable.length * totalWorkDays;
      let actualAttend = 0;

      for (const emp of countable) {
        const empAtts = attByEmp.get(emp.id) ?? [];
        actualAttend += empAtts.filter((a) => a.clockIn).length;
      }

      const attendanceRate =
        shouldAttend > 0 ? Math.round((actualAttend / shouldAttend) * 1000) / 10 : 0;

      return {
        department: dept.name,
        employeeCount: deptEmployees.length,
        totalWorkDays,
        shouldAttend,
        actualAttend,
        attendanceRate,
      };
    });

    const leaveTypeMap = new Map<string, { total: number; used: number }>();
    for (const b of balances) {
      const name = b.leaveType?.name ?? '未知';
      const existing = leaveTypeMap.get(name) ?? { total: 0, used: 0 };
      existing.total += Number(b.totalDays ?? 0);
      existing.used += Number(b.usedDays ?? 0);
      leaveTypeMap.set(name, existing);
    }
    const leaveTypeStats = Array.from(leaveTypeMap.entries()).map(([name, stats]) => ({
      leaveType: name,
      totalDays: stats.total,
      usedDays: stats.used,
      usageRate: stats.total > 0 ? Math.round((stats.used / stats.total) * 1000) / 10 : 0,
    }));

    return {
      year,
      totalWorkDays,
      annualLeave: {
        totalDays: totalAnnualDays,
        usedDays: usedAnnualDays,
        usageRate: annualLeaveUsageRate,
        details: annualLeaveDetails,
      },
      departmentStats,
      leaveTypeStats,
    };
  }

  async getAnnualLeaveRemaining(query: AnnualStatsQueryDto) {
    const { year } = query;

    const employees = await this.employeeRepo.find({
      where: { status: 'active' },
      relations: ['department'],
      order: { empNo: 'ASC' },
    });

    const balances = await this.leaveBalanceRepo.find({
      where: { year },
      relations: ['leaveType'],
    });

    const annualBalances = balances.filter(
      (b) => b.leaveType?.code === 'ANNUAL' || b.leaveType?.name?.includes('特休'),
    );
    const balanceByEmp = new Map(annualBalances.map((b) => [b.employeeId, b]));

    const records = employees.map((emp) => {
      const b = balanceByEmp.get(emp.id);
      const total = b ? Number(b.totalDays ?? 0) : 0;
      const used = b ? Number(b.usedDays ?? 0) : 0;
      const remaining = b ? Number(b.remainingDays ?? total - used) : 0;
      return {
        employeeId: emp.id,
        empNo: emp.empNo,
        name: emp.name,
        department: emp.department?.name ?? null,
        hireDate: emp.hireDate,
        totalDays: total,
        usedDays: used,
        remainingDays: remaining,
      };
    });

    const summary = {
      totalEmployees: records.length,
      totalDays: records.reduce((s, r) => s + r.totalDays, 0),
      usedDays: records.reduce((s, r) => s + r.usedDays, 0),
      remainingDays: records.reduce((s, r) => s + r.remainingDays, 0),
    };

    return { year, summary, records };
  }

  async getCustomRangeReport(query: CustomRangeQueryDto) {
    const { startDate, endDate, departmentId } = query;

    const startYear = parseInt(startDate.substring(0, 4), 10);
    const endYear = parseInt(endDate.substring(0, 4), 10);
    const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

    const empWhere: FindOptionsWhere<Employee> = { status: 'active' };
    if (departmentId) empWhere.departmentId = departmentId;

    const [employees, attendances, leaves, holidayMaps, defaultShift] = await Promise.all([
      this.employeeRepo.find({
        where: empWhere,
        relations: ['department', 'shift'],
        order: { empNo: 'ASC' },
      }),
      this.attendanceRepo.find({ where: { date: Between(startDate, endDate) } }),
      this.findApprovedLeavesOverlapping(startDate, endDate),
      this.workCalendar.loadHolidayMapsForYears(years),
      this.getDefaultShift(),
    ]);

    const workDays = this.workCalendar.countWorkDaysInRangeWith(startDate, endDate, holidayMaps);

    const attByEmp = groupBy(attendances, (a) => a.employeeId);
    const leavesByEmp = groupBy(leaves, (l) => l.employeeId);

    const records = employees.map((emp) => {
      const atts = attByEmp.get(emp.id) ?? [];
      const empLeaves = leavesByEmp.get(emp.id) ?? [];
      const exempt = isClockExempt(emp.role, emp.noClockRequired);
      const effectiveShift = emp.shift ?? defaultShift;

      const attendanceDays = exempt ? 0 : atts.filter((a) => a.clockIn).length;
      const absentDays = exempt ? 0 : atts.filter((a) => a.status === 'absent').length;
      const remoteDays = exempt ? 0 : atts.filter((a) => this.hasRemoteClock(a)).length;

      let lateTimes = 0;
      let lateMinutes = 0;
      let earlyLeaveTimes = 0;
      let earlyLeaveMinutes = 0;

      if (!exempt) {
        for (const att of atts) {
          const isNonWork = this.workCalendar.isNonWorkDayWith(att.date, holidayMaps);
          const stats = computeRecordStats(att, effectiveShift, empLeaves, isNonWork);
          if (stats.lateMinutes > 0) {
            lateTimes++;
            lateMinutes += stats.lateMinutes;
          }
          if (stats.earlyLeaveMinutes > 0) {
            earlyLeaveTimes++;
            earlyLeaveMinutes += stats.earlyLeaveMinutes;
          }
        }
      }

      const overtimeHours = exempt ? 0 : atts.reduce((s, a) => s + Number(a.overtimeHours ?? 0), 0);
      const totalMealAllowance = exempt ? 0 : atts.reduce((s, a) => s + (a.mealAllowance ?? 0), 0);

      const leaveHours = empLeaves.reduce((s, l) => s + Number(l.hours ?? 0), 0);
      const leaveBreakdown = aggregateLeaveBreakdown(empLeaves);

      return {
        employeeId: emp.id,
        empNo: emp.empNo,
        name: emp.name,
        department: emp.department?.name ?? null,
        shouldWorkDays: exempt ? 0 : workDays,
        attendanceDays,
        absentDays,
        lateTimes,
        lateMinutes,
        earlyLeaveTimes,
        earlyLeaveMinutes,
        remoteDays,
        overtimeHours: Math.round(overtimeHours * 10) / 10,
        totalMealAllowance,
        leaveHours,
        leaveBreakdown,
        noClockRequired: exempt,
      };
    });

    return { startDate, endDate, workDays, records };
  }

  async findApprovedLeavesOverlapping(startDate: string, endDate: string): Promise<LeaveRequest[]> {
    const leaves = await this.leaveRequestRepo.find({
      where: {
        overallStatus: 'approved',
        startDate: LessThanOrEqual(endDate),
        endDate: MoreThanOrEqual(startDate),
      },
      relations: ['leaveType'],
    });

    return this.dedupeLeaveRequests(leaves);
  }

  private async getDefaultShift(): Promise<Shift | null> {
    return this.shiftRepo.findOne({ where: { isDefault: true } });
  }

  private hasRemoteClock(attendance: Attendance): boolean {
    return (
      attendance.isRemote === true ||
      Boolean(attendance.photoUrl) ||
      Boolean(attendance.clockOutPhotoUrl)
    );
  }

  private dedupeLeaveRequests(leaveRequests: LeaveRequest[]): LeaveRequest[] {
    const idSeen = new Set<string>();
    const contentSeen = new Set<string>();
    const result: LeaveRequest[] = [];

    for (const leaveRequest of leaveRequests) {
      if (idSeen.has(leaveRequest.id)) continue;
      idSeen.add(leaveRequest.id);

      const contentKey = this.getLeaveRequestContentKey(leaveRequest);
      if (contentSeen.has(contentKey)) continue;
      contentSeen.add(contentKey);

      result.push(leaveRequest);
    }

    return result;
  }

  private getLeaveRequestContentKey(leaveRequest: LeaveRequest): string {
    return [
      leaveRequest.employeeId,
      leaveRequest.leaveTypeId,
      leaveRequest.startDate,
      leaveRequest.endDate,
      leaveRequest.unit,
      normalizeTime(leaveRequest.startTime),
      normalizeTime(leaveRequest.endTime),
      Number(leaveRequest.hours ?? 0).toFixed(1),
    ].join('|');
  }
}
