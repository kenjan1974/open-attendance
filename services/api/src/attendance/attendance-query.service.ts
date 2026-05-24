import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { MakeupRequest } from '../makeup/entities/makeup-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { WorkCalendarService } from '../calendar/work-calendar.service';
import {
  AnomalyDetectionService,
  type HalfDayLeaveContext,
  computeExpectedClockOut,
  computeLateMinutes,
} from './anomaly-detection.service';
import {
  ATTENDANCE_RESPONSE_STATUS,
  ATTENDANCE_STATUS,
  AttendanceStatus,
} from './attendance.constants';
import { Attendance } from './entities/attendance.entity';
import {
  getTodayDateString,
  normalizeTime,
  resolveHalfDayPeriod,
} from './utils/attendance-time.util';

@Injectable()
export class AttendanceQueryService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepository: Repository<Attendance>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(OvertimeRequest)
    private readonly overtimeRequestRepository: Repository<OvertimeRequest>,
    @InjectRepository(MakeupRequest)
    private readonly makeupRequestRepository: Repository<MakeupRequest>,
    @InjectRepository(Shift)
    private readonly shiftRepository: Repository<Shift>,
    private readonly anomalyDetectionService: AnomalyDetectionService,
    private readonly workCalendar: WorkCalendarService,
  ) {}

  async getToday(employeeId: string) {
    const today = getTodayDateString();
    const attendance = await this.attendanceRepository.findOne({
      where: { employeeId, date: today },
    });

    return {
      date: today,
      clockIn: attendance?.clockIn ?? null,
      clockOut: attendance?.clockOut ?? null,
      clockInMethod: attendance?.clockInMethod ?? null,
      clockOutMethod: attendance?.clockOutMethod ?? null,
      isRemote: attendance?.isRemote ?? false,
      photoUrl: attendance?.photoUrl ?? null,
      clockOutPhotoUrl: attendance?.clockOutPhotoUrl ?? null,
      status: attendance?.status ?? ATTENDANCE_RESPONSE_STATUS.NOT_CLOCKED,
    };
  }

  async getMonthly(employeeId: string, year: number, month: number) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const [
      employee,
      defaultShift,
      records,
      rawLeaveRequests,
      overtimeRequests,
      makeupRequests,
      holidayMaps,
    ] = await Promise.all([
      this.employeeRepository.findOne({ where: { id: employeeId }, relations: ['shift'] }),
      this.getDefaultShift(),
      this.attendanceRepository.find({
        where: { employeeId, date: Between(startDate, endDate) },
        order: { date: 'ASC' },
      }),
      this.leaveRequestRepository.find({
        where: {
          employeeId,
          overallStatus: 'approved',
          startDate: LessThanOrEqual(endDate),
          endDate: MoreThanOrEqual(startDate),
        },
        relations: ['leaveType'],
      }),
      this.overtimeRequestRepository.find({
        where: { employeeId, overallStatus: 'approved', date: Between(startDate, endDate) },
      }),
      this.makeupRequestRepository.find({
        where: { employeeId, date: Between(startDate, endDate) },
      }),
      this.workCalendar.loadHolidayMaps(year),
    ]);

    const leaveRequests = this.dedupeLeaveRequests(rawLeaveRequests);
    const effectiveShift = employee?.shift ?? defaultShift;
    const approvedOTDates = new Set(overtimeRequests.map((o) => o.date));

    const enrichedRecords = records.map((r) => {
      let workHours: number | null = null;
      if (r.clockIn && r.clockOut) {
        const ms = new Date(r.clockOut).getTime() - new Date(r.clockIn).getTime();
        workHours = Math.round(((ms / 60000) * 100) / 60) / 100;
      }

      const dayLeaves = leaveRequests
        .filter((lr) => lr.startDate <= r.date && lr.endDate >= r.date)
        .map((lr) => ({
          id: lr.id,
          leaveTypeName: lr.leaveType?.name ?? '',
          hours: lr.hours,
          unit: lr.unit,
          overallStatus: lr.overallStatus,
          startDate: lr.startDate,
          endDate: lr.endDate,
        }));

      let status = r.status;
      let lateMinutes = 0;
      let earlyLeaveMinutes = 0;

      const isNonWork = this.workCalendar.isNonWorkDayWith(r.date, holidayMaps);
      const hasShiftStart = effectiveShift?.startTime;

      if (r.clockIn && hasShiftStart && !isNonWork) {
        const halfDay = this.getHalfDayContextSync(leaveRequests, r.date, r.clockIn, r.clockOut);
        lateMinutes = computeLateMinutes(r.clockIn, effectiveShift.startTime!, halfDay);

        if (r.clockOut) {
          const expectedOut = computeExpectedClockOut(r.clockIn, effectiveShift, halfDay);
          earlyLeaveMinutes =
            r.clockOut < expectedOut
              ? Math.floor((expectedOut.getTime() - r.clockOut.getTime()) / 60000)
              : 0;

          if (lateMinutes > 0 && earlyLeaveMinutes > 0) {
            status = ATTENDANCE_STATUS.LATE;
          } else if (lateMinutes > 0) {
            status = ATTENDANCE_STATUS.LATE;
          } else if (earlyLeaveMinutes > 0) {
            status = ATTENDANCE_STATUS.EARLY_LEAVE;
          } else {
            status = ATTENDANCE_STATUS.NORMAL;
          }
        } else {
          if (r.status === ATTENDANCE_STATUS.MISSING_CLOCK_OUT) {
            status = ATTENDANCE_STATUS.MISSING_CLOCK_OUT;
          } else {
            status = lateMinutes > 0 ? ATTENDANCE_STATUS.LATE : ATTENDANCE_STATUS.NORMAL;
          }
        }
      }

      return {
        date: r.date,
        clockIn: r.clockIn,
        clockOut: r.clockOut,
        clockInMethod: r.clockInMethod,
        clockOutMethod: r.clockOutMethod,
        status,
        isRemote: r.isRemote,
        photoUrl: r.photoUrl,
        clockOutPhotoUrl: r.clockOutPhotoUrl,
        workHours,
        lateMinutes: lateMinutes > 0 ? lateMinutes : null,
        earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null,
        leaves: dayLeaves,
        overtimeHours: Number(r.overtimeHours ?? 0),
      };
    });

    const attendanceStatuses: readonly AttendanceStatus[] = [
      ATTENDANCE_STATUS.NORMAL,
      ATTENDANCE_STATUS.LATE,
      ATTENDANCE_STATUS.EARLY_LEAVE,
    ];
    const attendanceDays = enrichedRecords.filter((r) =>
      attendanceStatuses.includes(r.status),
    ).length;
    const lateTimes = enrichedRecords.filter(
      (r) => r.status === ATTENDANCE_STATUS.LATE || (r.lateMinutes ?? 0) > 0,
    ).length;
    const earlyLeaveTimes = enrichedRecords.filter(
      (r) => r.status === ATTENDANCE_STATUS.EARLY_LEAVE || (r.earlyLeaveMinutes ?? 0) > 0,
    ).length;
    const leaveHours = leaveRequests.reduce((sum, lr) => sum + Number(lr.hours), 0);

    let overtimeHours = 0;
    for (const r of enrichedRecords) {
      const hours = r.overtimeHours;
      if (hours <= 0) continue;
      const isNonWorkday = this.workCalendar.isNonWorkDayWith(r.date, holidayMaps);
      if (!isNonWorkday || approvedOTDates.has(r.date)) {
        overtimeHours += hours;
      }
    }

    const allLeaves = leaveRequests.map((lr) => ({
      id: lr.id,
      leaveTypeName: lr.leaveType?.name ?? '',
      hours: lr.hours,
      unit: lr.unit,
      overallStatus: lr.overallStatus,
      startDate: lr.startDate,
      endDate: lr.endDate,
    }));

    const seenOtKeys = new Set<string>();
    const allOvertimes = overtimeRequests
      .filter((ot) => {
        const key = `${ot.employeeId}|${ot.date}|${ot.startTime}|${ot.endTime}`;
        if (seenOtKeys.has(key)) return false;
        seenOtKeys.add(key);
        return true;
      })
      .map((ot) => ({
        id: ot.id,
        date: ot.date,
        startTime: ot.startTime,
        endTime: ot.endTime,
        hours: Number(ot.hours),
        overtimeType: ot.overtimeType,
        overallStatus: ot.overallStatus,
      }));

    const seenMkKeys = new Set<string>();
    const allMakeups = makeupRequests
      .filter((mr) => {
        if (mr.overallStatus === 'cancelled') return false;
        const key = `${mr.employeeId}|${mr.date}|${mr.type}|${mr.makeupTime}`;
        if (seenMkKeys.has(key)) return false;
        seenMkKeys.add(key);
        return true;
      })
      .map((mr) => ({
        id: mr.id,
        date: mr.date,
        makeupTime: mr.makeupTime,
        type: mr.type,
        overallStatus: mr.overallStatus,
      }));

    return {
      year,
      month,
      records: enrichedRecords.map((r) => ({
        ...r,
        overtimeHours: r.overtimeHours > 0 ? r.overtimeHours : undefined,
      })),
      allLeaves,
      allOvertimes,
      allMakeups,
      summary: {
        attendanceDays,
        lateTimes,
        earlyLeaveTimes,
        leaveHours: Math.round(leaveHours * 10) / 10,
        overtimeHours: Math.round(overtimeHours * 100) / 100,
      },
    };
  }

  private async getDefaultShift(): Promise<Shift | null> {
    return this.shiftRepository.findOne({ where: { isDefault: true } });
  }

  /** 不發 DB 查詢的半天假上下文（從已載入的 leaveRequests 計算） */
  private getHalfDayContextSync(
    leaveRequests: LeaveRequest[],
    date: string,
    clockIn?: Date | null,
    clockOut?: Date | null,
  ): HalfDayLeaveContext {
    let hasMorningHalfLeave = false;
    let hasAfternoonHalfLeave = false;
    for (const lv of leaveRequests) {
      const period = resolveHalfDayPeriod(lv, date, clockIn, clockOut);
      if (period === 'morning') hasMorningHalfLeave = true;
      if (period === 'afternoon') hasAfternoonHalfLeave = true;
    }
    return { hasMorningHalfLeave, hasAfternoonHalfLeave };
  }

  /** ID 與內容雙重去重，避免 JOIN 或雙送造成月曆假單重複顯示 */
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
