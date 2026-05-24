import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Attendance } from '../../attendance/entities/attendance.entity';
import { isClockExempt } from '../../attendance/anomaly-detection.service';
import { Employee } from '../../employees/entities/employee.entity';
import { Shift } from '../../shifts/entities/shift.entity';
import { OvertimeRequest } from '../../overtime/entities/overtime-request.entity';
import { WorkCalendarService } from '../../calendar/work-calendar.service';
import { PayrollQueryDto } from '../dto/report-query.dto';
import {
  computeActualOvertimeHours,
  computeRecordStats,
  groupBy,
  monthRange,
} from '../utils/report-helpers.util';
import { ReportQueryService } from './report-query.service';

@Injectable()
export class PayrollCalculationService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(Shift)
    private readonly shiftRepo: Repository<Shift>,
    @InjectRepository(OvertimeRequest)
    private readonly overtimeRequestRepo: Repository<OvertimeRequest>,
    private readonly workCalendar: WorkCalendarService,
    private readonly reportQuery: ReportQueryService,
  ) {}

  async getPayrollReport(query: PayrollQueryDto) {
    const { year, month } = query;
    const { startDate, endDate } = monthRange(year, month);

    const holidayMaps = await this.workCalendar.loadHolidayMaps(year);
    const workDays = this.workCalendar.countWorkDaysInRangeWith(startDate, endDate, holidayMaps);

    const [employees, defaultShift] = await Promise.all([
      this.employeeRepo.find({
        where: { status: 'active' },
        relations: ['department', 'shift'],
        order: { empNo: 'ASC' },
      }),
      this.shiftRepo.findOne({ where: { isDefault: true } }),
    ]);

    const attendances = await this.attendanceRepo.find({
      where: { date: Between(startDate, endDate) },
    });

    const leaves = await this.reportQuery.findApprovedLeavesOverlapping(startDate, endDate);

    const overtimes = await this.overtimeRequestRepo.find({
      where: { overallStatus: 'approved', date: Between(startDate, endDate) },
    });

    const approvedOTDates = new Set(overtimes.map((o) => `${o.employeeId}:${o.date}`));

    const attByEmp = groupBy(attendances, (a) => a.employeeId);
    const leavesByEmp = groupBy(leaves, (l) => l.employeeId);

    const records = employees.map((emp) => {
      const atts = attByEmp.get(emp.id) ?? [];
      const empLeaves = leavesByEmp.get(emp.id) ?? [];
      const exempt = isClockExempt(emp.role, emp.noClockRequired);

      const actualWorkDays = exempt ? 0 : atts.filter((a) => a.clockIn).length;
      const effectiveShift = emp.shift ?? defaultShift;
      let totalLateMinutes = 0;
      let totalEarlyLeaveMinutes = 0;
      if (!exempt) {
        for (const att of atts) {
          const isNonWork = this.workCalendar.isNonWorkDayWith(att.date, holidayMaps);
          const stats = computeRecordStats(att, effectiveShift, empLeaves, isNonWork);
          totalLateMinutes += stats.lateMinutes;
          totalEarlyLeaveMinutes += stats.earlyLeaveMinutes;
        }
      }
      const lateDeductionUnits = Math.ceil(totalLateMinutes / 30);
      const earlyLeaveDeductionUnits = Math.ceil(totalEarlyLeaveMinutes / 30);
      const totalMealAllowance = exempt ? 0 : atts.reduce((s, a) => s + (a.mealAllowance ?? 0), 0);

      const unpaidLeaveHours = empLeaves
        .filter((l) => l.leaveType?.payType === 'unpaid')
        .reduce((s, l) => s + Number(l.hours ?? 0), 0);
      const halfPayLeaveHours = empLeaves
        .filter((l) => l.leaveType?.payType === 'half')
        .reduce((s, l) => s + Number(l.hours ?? 0), 0);
      const fullPayLeaveHours = empLeaves
        .filter((l) => l.leaveType?.payType === 'full')
        .reduce((s, l) => s + Number(l.hours ?? 0), 0);

      const {
        weekday: weekdayOvertimeHours,
        weekend: weekendOvertimeHours,
        holiday: holidayOvertimeHours,
      } = exempt
        ? { weekday: 0, weekend: 0, holiday: 0 }
        : computeActualOvertimeHours(atts, approvedOTDates, holidayMaps, this.workCalendar);

      // 薪資試算（新規則：日薪 = 月薪/30；時薪 = 月薪/240）
      const monthlySalary = emp.monthlySalary != null ? Number(emp.monthlySalary) : 0;
      const dailySalary = monthlySalary > 0 ? monthlySalary / 30 : 0;
      const hourlyRate = monthlySalary > 0 ? monthlySalary / 240 : 0;

      // 扣薪：遲到/早退一基數扣半小時時薪（時薪/2）
      const lateDeduction =
        exempt || hourlyRate === 0 ? 0 : Math.round(lateDeductionUnits * (hourlyRate / 2));
      const earlyLeaveDeduction =
        exempt || hourlyRate === 0 ? 0 : Math.round(earlyLeaveDeductionUnits * (hourlyRate / 2));
      const unpaidLeaveDeduction = hourlyRate === 0 ? 0 : Math.round(unpaidLeaveHours * hourlyRate);
      const halfPayLeaveDeduction =
        hourlyRate === 0 ? 0 : Math.round(halfPayLeaveHours * hourlyRate * 0.5);

      // 加班費（暫以 1 倍試算；實際倍率由人事覆核調整）
      const overtimePay =
        exempt || hourlyRate === 0
          ? 0
          : Math.round(
              (weekdayOvertimeHours + weekendOvertimeHours + holidayOvertimeHours) * hourlyRate,
            );

      const estimatedNetSalary =
        monthlySalary -
        lateDeduction -
        earlyLeaveDeduction -
        unpaidLeaveDeduction -
        halfPayLeaveDeduction +
        overtimePay +
        totalMealAllowance;

      return {
        employeeId: emp.id,
        empNo: emp.empNo,
        name: emp.name,
        department: emp.department?.name ?? null,
        position: emp.position ?? null,
        monthlySalary,
        dailySalary: Math.round(dailySalary),
        hourlyRate: Math.round(hourlyRate),
        shouldWorkDays: exempt ? 0 : workDays,
        actualWorkDays,
        lateDeductionUnits,
        earlyLeaveDeductionUnits,
        lateDeduction,
        earlyLeaveDeduction,
        unpaidLeaveHours,
        halfPayLeaveHours,
        fullPayLeaveHours,
        unpaidLeaveDeduction,
        halfPayLeaveDeduction,
        weekdayOvertimeHours: exempt ? 0 : Math.round(weekdayOvertimeHours * 10) / 10,
        weekendOvertimeHours: exempt ? 0 : Math.round(weekendOvertimeHours * 10) / 10,
        holidayOvertimeHours: exempt ? 0 : Math.round(holidayOvertimeHours * 10) / 10,
        overtimePay,
        totalMealAllowance,
        estimatedNetSalary: monthlySalary > 0 ? estimatedNetSalary : 0,
        remark: exempt ? '免打卡員工' : '',
        noClockRequired: exempt,
      };
    });

    return { year, month, workDays, records };
  }
}
