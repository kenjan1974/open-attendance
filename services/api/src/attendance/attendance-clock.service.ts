import { createHmac } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { BusinessException } from '../common/exceptions/business.exception';
import { Department } from '../departments/entities/department.entity';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Shift } from '../shifts/entities/shift.entity';
import { WorkCalendarService } from '../calendar/work-calendar.service';
import { AnomalyDetectionService, HalfDayLeaveContext } from './anomaly-detection.service';
import { timeOfDayTW } from '../common/date-tw.util';
import { AttendanceLocationService } from './attendance-location.service';
import { ATTENDANCE_STATUS } from './attendance.constants';
import { ClockInDto } from './dto/clock-in.dto';
import { ClockOutDto } from './dto/clock-out.dto';
import { Attendance } from './entities/attendance.entity';
import { formatDate, getTodayDateString, resolveHalfDayPeriod } from './utils/attendance-time.util';

@Injectable()
export class AttendanceClockService {
  private readonly logger = new Logger(AttendanceClockService.name);

  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepository: Repository<Attendance>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(Department)
    private readonly departmentRepository: Repository<Department>,
    @InjectRepository(Shift)
    private readonly shiftRepository: Repository<Shift>,
    private readonly locationService: AttendanceLocationService,
    private readonly anomalyDetectionService: AnomalyDetectionService,
    private readonly notificationsService: NotificationsService,
    private readonly workCalendar: WorkCalendarService,
    private readonly configService: ConfigService,
  ) {}

  async clockIn(employeeId: string, dto: ClockInDto, clientIp?: string): Promise<Attendance> {
    const today = getTodayDateString();

    const existing = await this.attendanceRepository.findOne({
      where: { employeeId, date: today },
    });
    if (existing?.clockIn) {
      throw new BusinessException('今日已打上班卡', 'ALREADY_CLOCKED_IN', HttpStatus.CONFLICT);
    }

    const deviceHash = this.hashDeviceId(dto.deviceId);
    await this.assertDeviceAvailableForClockIn(employeeId, today, deviceHash);

    const { method: resolvedMethod } = await this.locationService.validateLocationAndWifi(
      dto,
      clientIp,
    );

    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: ['shift'],
    });

    const clockInTime = new Date();
    const attendance =
      existing ??
      this.attendanceRepository.create({
        employeeId,
        date: today,
        shiftId: employee?.shiftId ?? null,
      });

    attendance.clockIn = clockInTime;
    attendance.clockInLat = dto.lat ?? null;
    attendance.clockInLng = dto.lng ?? null;
    attendance.clockInMethod = resolvedMethod;
    attendance.clockInWifiSsid = dto.wifiSsid ?? null;
    attendance.clockInDeviceHash = deviceHash;
    attendance.clockInDevicePlatform = dto.devicePlatform ?? null;
    attendance.clockInDeviceModel = dto.deviceModel ?? null;
    attendance.isRemote = dto.isRemote ?? false;
    attendance.photoUrl = dto.photoUrl ?? null;

    const effectiveShift = employee?.shift ?? (await this.getDefaultShift());
    const halfDay = await this.getHalfDayContext(employeeId, today);

    const isNonWorkDay = await this.workCalendar.isNonWorkDay(today);
    if (isNonWorkDay || !effectiveShift?.startTime) {
      attendance.status = ATTENDANCE_STATUS.NORMAL;
    } else if (halfDay.hasMorningHalfLeave) {
      const returnTime = timeOfDayTW(clockInTime, '14:00');
      if (clockInTime > returnTime) {
        attendance.status = ATTENDANCE_STATUS.LATE;
        attendance.lateMinutes = Math.floor((clockInTime.getTime() - returnTime.getTime()) / 60000);
      } else {
        attendance.status = ATTENDANCE_STATUS.NORMAL;
      }
    } else {
      // 新規則：08:00-09:35 皆為彈性（不算遲到），09:36 開始算遲到，以 09:30 為基準
      const standardStart = timeOfDayTW(clockInTime, effectiveShift.startTime);
      const cap = new Date(standardStart.getTime() + 60 * 60000); // 09:30
      const lateThreshold = new Date(cap.getTime() + 6 * 60000); // 09:36

      if (clockInTime < lateThreshold) {
        attendance.status = ATTENDANCE_STATUS.NORMAL;
      } else {
        attendance.status = ATTENDANCE_STATUS.LATE;
        attendance.lateMinutes = Math.floor((clockInTime.getTime() - cap.getTime()) / 60000);
      }
    }

    const saved = await this.attendanceRepository.save(attendance);

    try {
      const anomalies = await this.anomalyDetectionService.detectOnClockIn(
        saved,
        effectiveShift,
        employee?.role,
        employee?.noClockRequired,
        halfDay,
      );
      if (anomalies.length > 0) {
        this.notificationsService
          .sendReminderToMany([employeeId], {
            type: 'anomaly_alert',
            detail: anomalies.join('\n'),
          })
          .catch((err) => this.logger.error(`異常通知發送失敗（上班）：${err}`));
      }
    } catch (err) {
      this.logger.error(`異常偵測失敗（上班）：${err}`);
    }

    this.logger.log(
      `上班打卡成功：員工 ${employeeId}，方式 ${dto.method}，外勤 ${dto.isRemote ?? false}`,
    );

    if (dto.isRemote) {
      this.notifyManagerRemoteClock(employeeId, employee?.name ?? '', saved.id).catch((err) =>
        this.logger.error(`外勤打卡通知主管失敗：${err}`),
      );
    }

    return saved;
  }

  async clockOut(employeeId: string, dto: ClockOutDto, clientIp?: string): Promise<Attendance> {
    const today = getTodayDateString();

    let attendance = await this.attendanceRepository.findOne({
      where: { employeeId, date: today, clockIn: Not(IsNull()), clockOut: IsNull() },
    });

    if (!attendance) {
      const yesterday = formatDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
      attendance = await this.attendanceRepository.findOne({
        where: { employeeId, date: yesterday, clockIn: Not(IsNull()), clockOut: IsNull() },
      });
    }

    if (!attendance || !attendance.clockIn) {
      throw new BusinessException('尚未打上班卡，無法打下班卡', 'NOT_CLOCKED_IN');
    }
    if (attendance.clockOut) {
      throw new BusinessException('今日已打下班卡', 'ALREADY_CLOCKED_OUT', HttpStatus.CONFLICT);
    }

    const deviceHash = this.hashDeviceId(dto.deviceId);
    await this.assertDeviceAvailableForClockOut(employeeId, today, deviceHash);

    const { method: resolvedMethod } = await this.locationService.validateLocationAndWifi(
      dto,
      clientIp,
    );

    const clockOutTime = new Date();

    if (clockOutTime < attendance.clockIn) {
      throw new BusinessException('下班時間不得早於上班時間', 'INVALID_CLOCK_TIME');
    }

    attendance.clockOut = clockOutTime;
    attendance.clockOutLat = dto.lat ?? null;
    attendance.clockOutLng = dto.lng ?? null;
    attendance.clockOutMethod = resolvedMethod;
    attendance.clockOutWifiSsid = dto.wifiSsid ?? null;
    attendance.clockOutDeviceHash = deviceHash;
    attendance.clockOutDevicePlatform = dto.devicePlatform ?? null;
    attendance.clockOutDeviceModel = dto.deviceModel ?? null;
    attendance.clockOutPhotoUrl = dto.photoUrl ?? null;
    if (dto.isRemote) {
      attendance.isRemote = true;
    }

    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: ['shift'],
    });

    const effectiveShift = employee?.shift ?? (await this.getDefaultShift());

    const clockInDate = new Date(attendance.clockIn);
    clockInDate.setHours(0, 0, 0, 0);
    const clockOutDate = new Date(clockOutTime);
    clockOutDate.setHours(0, 0, 0, 0);
    attendance.isOvernight = clockOutDate.getTime() > clockInDate.getTime();

    const clockInDateStr = formatDate(attendance.clockIn);
    const halfDay = await this.getHalfDayContext(
      employeeId,
      clockInDateStr,
      attendance.clockIn,
      clockOutTime,
    );

    const isNonWorkDay = await this.workCalendar.isNonWorkDay(today);
    if (!isNonWorkDay) {
      if (effectiveShift?.startTime) {
        const requiredClockOut = this.anomalyDetectionService.calculateExpectedClockOut(
          attendance.clockIn,
          effectiveShift,
          halfDay,
        );
        attendance.expectedClockOut = requiredClockOut;

        if (clockOutTime < requiredClockOut) {
          const earlyMinutes = Math.floor(
            (requiredClockOut.getTime() - clockOutTime.getTime()) / 60000,
          );
          attendance.earlyLeaveMinutes = earlyMinutes;
          if (attendance.status !== ATTENDANCE_STATUS.LATE) {
            attendance.status = ATTENDANCE_STATUS.EARLY_LEAVE;
          }
        }

        if (!halfDay.hasAfternoonHalfLeave) {
          const overtimeStart =
            this.anomalyDetectionService.calculateOvertimeStart(requiredClockOut);
          if (clockOutTime > overtimeStart) {
            const overtimeMinutes = (clockOutTime.getTime() - overtimeStart.getTime()) / 60000;
            const overtimeHours = Math.floor(overtimeMinutes / 60);
            if (overtimeHours >= 1) {
              attendance.overtimeHours = overtimeHours;
              attendance.mealAllowance = overtimeHours >= 2 ? 200 : 0;
            }
          }
        }
      } else if (effectiveShift?.shiftType === 'flexible' && effectiveShift.minHours) {
        const workedMs = clockOutTime.getTime() - attendance.clockIn.getTime();
        const workedHours = workedMs / (1000 * 60 * 60);
        if (workedHours < Number(effectiveShift.minHours)) {
          attendance.status = ATTENDANCE_STATUS.INSUFFICIENT_HOURS;
        }
      }
    } else {
      if (attendance.clockIn && clockOutTime) {
        const holidayResult = this.anomalyDetectionService.calculateHolidayOvertime(
          attendance.clockIn,
          clockOutTime,
        );
        if (holidayResult.rawHours >= 1) {
          attendance.overtimeHours = holidayResult.actualHours;
          attendance.mealAllowance = holidayResult.mealAllowance;
        }
      }
    }

    const saved = await this.attendanceRepository.save(attendance);

    try {
      const anomalies = await this.anomalyDetectionService.detectOnClockOut(
        saved,
        effectiveShift,
        employee?.role,
        employee?.noClockRequired,
        halfDay,
      );
      if (anomalies.length > 0) {
        this.notificationsService
          .sendReminderToMany([employeeId], {
            type: 'anomaly_alert',
            detail: anomalies.join('\n'),
          })
          .catch((err) => this.logger.error(`異常通知發送失敗（下班）：${err}`));
      }
    } catch (err) {
      this.logger.error(`異常偵測失敗（下班）：${err}`);
    }

    this.logger.log(`下班打卡成功：員工 ${employeeId}，方式 ${dto.method}`);
    return saved;
  }

  private async getDefaultShift(): Promise<Shift | null> {
    return this.shiftRepository.findOne({ where: { isDefault: true } });
  }

  private hashDeviceId(deviceId: string): string {
    const secret =
      this.configService.get<string>('DEVICE_HASH_SECRET') ??
      this.configService.getOrThrow<string>('JWT_SECRET');

    return createHmac('sha256', secret).update(deviceId.trim().toLowerCase()).digest('hex');
  }

  private async assertDeviceAvailableForClockIn(
    employeeId: string,
    date: string,
    deviceHash: string,
  ): Promise<void> {
    const conflict = await this.attendanceRepository.findOne({
      where: {
        date,
        clockIn: Not(IsNull()),
        clockInDeviceHash: deviceHash,
        employeeId: Not(employeeId),
      },
      select: ['id'],
    });

    if (conflict) {
      throw new BusinessException(
        '此手機今日已完成上班打卡，請使用本人手機打卡',
        'DEVICE_ALREADY_CLOCKED_IN_TODAY',
        HttpStatus.CONFLICT,
      );
    }
  }

  private async assertDeviceAvailableForClockOut(
    employeeId: string,
    date: string,
    deviceHash: string,
  ): Promise<void> {
    const conflict = await this.attendanceRepository.findOne({
      where: {
        date,
        clockOut: Not(IsNull()),
        clockOutDeviceHash: deviceHash,
        employeeId: Not(employeeId),
      },
      select: ['id'],
    });

    if (conflict) {
      throw new BusinessException(
        '此手機今日已完成下班打卡，請使用本人手機打卡',
        'DEVICE_ALREADY_CLOCKED_OUT_TODAY',
        HttpStatus.CONFLICT,
      );
    }
  }

  private async getHalfDayContext(
    employeeId: string,
    date: string,
    clockIn?: Date | null,
    clockOut?: Date | null,
  ): Promise<HalfDayLeaveContext> {
    const leaves = await this.leaveRequestRepository.find({
      where: {
        employeeId,
        overallStatus: 'approved',
        startDate: LessThanOrEqual(date),
        endDate: MoreThanOrEqual(date),
      },
    });

    let hasMorningHalfLeave = false;
    let hasAfternoonHalfLeave = false;

    for (const lv of leaves) {
      const period = resolveHalfDayPeriod(lv, date, clockIn, clockOut);
      if (period === 'morning') hasMorningHalfLeave = true;
      if (period === 'afternoon') hasAfternoonHalfLeave = true;
    }

    return { hasMorningHalfLeave, hasAfternoonHalfLeave };
  }

  private async notifyManagerRemoteClock(
    employeeId: string,
    employeeName: string,
    attendanceId: string,
  ): Promise<void> {
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
    });
    if (!employee?.departmentId) return;

    const department = await this.departmentRepository.findOne({
      where: { id: employee.departmentId },
    });
    if (!department?.managerId) return;

    const title = '外勤打卡通知';
    const body = `${employeeName} 進行了外勤打卡，請留意。`;

    await this.notificationsService.sendRemoteClockInNotification(
      department.managerId,
      title,
      body,
      attendanceId,
    );
  }
}
