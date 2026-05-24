import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere } from 'typeorm';
import { AnomalyRecord } from './entities/anomaly-record.entity';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { Holiday } from '../holidays/entities/holiday.entity';
import { QueryAnomalyDto } from './dto/query-anomaly.dto';
import { isClockExempt } from '../attendance/anomaly-detection.service';
import { ANOMALY_STATUS, ANOMALY_TYPE } from './anomaly.constants';

@Injectable()
export class AnomalyService {
  constructor(
    @InjectRepository(AnomalyRecord)
    private readonly anomalyRepository: Repository<AnomalyRecord>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(Holiday)
    private readonly holidayRepo: Repository<Holiday>,
  ) {}

  async findAll(query: QueryAnomalyDto) {
    const {
      employeeId,
      startDate,
      endDate,
      anomalyType,
      status,
      severity,
      page = 1,
      limit = 20,
    } = query;

    const where: FindOptionsWhere<AnomalyRecord> = {};
    if (employeeId) where.employeeId = employeeId;
    if (anomalyType) where.anomalyType = anomalyType;
    if (status) where.status = status;
    if (severity) where.severity = severity;
    if (startDate && endDate) {
      where.date = Between(startDate, endDate);
    } else if (startDate) {
      where.date = Between(startDate, '9999-12-31');
    } else if (endDate) {
      where.date = Between('0000-01-01', endDate);
    }

    const [records, total] = await this.anomalyRepository.findAndCount({
      where,
      relations: ['employee'],
      order: { date: 'DESC', detectedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: records.map((r) => ({
        id: r.id,
        employeeId: r.employeeId,
        empNo: r.employee?.empNo ?? null,
        employeeName: r.employee?.name ?? null,
        date: r.date,
        anomalyType: r.anomalyType,
        severity: r.severity,
        description: r.description,
        status: r.status,
        detectedAt: r.detectedAt,
        resolvedBy: r.resolvedBy,
        resolvedAt: r.resolvedAt,
        resolutionType: r.resolutionType,
        resolutionNote: r.resolutionNote,
      })),
      meta: { total, page, limit },
    };
  }

  async findOne(id: string) {
    const record = await this.anomalyRepository.findOne({
      where: { id },
      relations: ['employee', 'resolver'],
    });
    if (!record) throw new NotFoundException('異常紀錄不存在');
    return record;
  }

  async resolve(id: string, resolverId: string, resolutionType: string, note?: string) {
    const record = await this.anomalyRepository.findOne({ where: { id } });
    if (!record) throw new NotFoundException('異常紀錄不存在');
    if (record.status !== ANOMALY_STATUS.PENDING) {
      throw new BadRequestException('此異常紀錄已處理');
    }

    record.status = ANOMALY_STATUS.RESOLVED;
    record.resolvedBy = resolverId;
    record.resolvedAt = new Date();
    record.resolutionType = resolutionType;
    record.resolutionNote = note ?? null;

    return this.anomalyRepository.save(record);
  }

  async getStats(startDate?: string, endDate?: string) {
    const qb = this.anomalyRepository.createQueryBuilder('a');

    if (startDate) qb.andWhere('a.date >= :startDate', { startDate });
    if (endDate) qb.andWhere('a.date <= :endDate', { endDate });

    const typeStats = await qb
      .select('a.anomaly_type', 'anomalyType')
      .addSelect('a.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('a.anomaly_type')
      .addGroupBy('a.status')
      .getRawMany<{ anomalyType: string; status: string; count: string }>();

    const severityStats = await this.anomalyRepository
      .createQueryBuilder('a')
      .select('a.severity', 'severity')
      .addSelect('COUNT(*)', 'count')
      .where(startDate ? 'a.date >= :startDate' : '1=1', { startDate })
      .andWhere(endDate ? 'a.date <= :endDate' : '1=1', { endDate })
      .groupBy('a.severity')
      .getRawMany<{ severity: string; count: string }>();

    // 統計
    const byType: Record<string, { pending: number; resolved: number; total: number }> = {};
    for (const row of typeStats) {
      if (!byType[row.anomalyType]) {
        byType[row.anomalyType] = { pending: 0, resolved: 0, total: 0 };
      }
      const count = parseInt(row.count, 10);
      byType[row.anomalyType].total += count;
      if (row.status === ANOMALY_STATUS.PENDING) {
        byType[row.anomalyType].pending += count;
      } else {
        byType[row.anomalyType].resolved += count;
      }
    }

    return {
      byType,
      bySeverity: severityStats.map((r) => ({
        severity: r.severity,
        count: parseInt(r.count, 10),
      })),
      totalPending: Object.values(byType).reduce((sum, v) => sum + v.pending, 0),
      totalResolved: Object.values(byType).reduce((sum, v) => sum + v.resolved, 0),
    };
  }

  /**
   * 批次偵測指定日期區間的出勤異常
   * 掃描所有在職員工，找出缺少打卡紀錄的工作日
   */
  async batchDetect(
    startDate: string,
    endDate: string,
  ): Promise<{ created: number; skipped: number }> {
    // 取得在職員工（排除老闆與免打卡員工）
    const allActive = await this.employeeRepo.find({
      where: { status: 'active' },
      select: ['id', 'name', 'role', 'noClockRequired'],
    });
    const employees = allActive.filter((e) => !isClockExempt(e.role, e.noClockRequired));

    // 取得區間內的假日
    const holidays = await this.holidayRepo.find({
      where: { date: Between(startDate, endDate) },
      select: ['date'],
    });
    const holidaySet = new Set(holidays.map((h) => h.date));

    // 取得區間內已有的出勤紀錄
    const attendances = await this.attendanceRepo.find({
      where: { date: Between(startDate, endDate) },
      select: ['employeeId', 'date', 'clockIn', 'clockOut'],
    });

    // 建立 employeeId+date -> attendance 的對應
    const attendanceMap = new Map<string, Attendance>();
    for (const att of attendances) {
      attendanceMap.set(`${att.employeeId}_${att.date}`, att);
    }

    // 取得區間內已有的異常紀錄（避免重複建立）
    const existingAnomalies = await this.anomalyRepository.find({
      where: { date: Between(startDate, endDate) },
      select: ['employeeId', 'date', 'anomalyType'],
    });
    const existingSet = new Set(
      existingAnomalies.map((a) => `${a.employeeId}_${a.date}_${a.anomalyType}`),
    );

    // 產生工作日清單（排除週末和假日）
    const workDays: string[] = [];
    const current = new Date(startDate);
    const end = new Date(endDate);
    while (current <= end) {
      const dayOfWeek = current.getDay();
      const dateStr = current.toISOString().slice(0, 10);
      if (dayOfWeek !== 0 && dayOfWeek !== 6 && !holidaySet.has(dateStr)) {
        workDays.push(dateStr);
      }
      current.setDate(current.getDate() + 1);
    }

    let created = 0;
    let skipped = 0;
    const newRecords: Partial<AnomalyRecord>[] = [];

    for (const emp of employees) {
      for (const day of workDays) {
        const key = `${emp.id}_${day}`;
        const att = attendanceMap.get(key);

        if (!att) {
          // 完全缺勤
          const anomalyKey = `${emp.id}_${day}_${ANOMALY_TYPE.MISSING_ATTENDANCE}`;
          if (existingSet.has(anomalyKey)) {
            skipped++;
            continue;
          }
          newRecords.push({
            employeeId: emp.id,
            date: day,
            anomalyType: ANOMALY_TYPE.MISSING_ATTENDANCE,
            severity: 'critical',
            description: `${emp.name} 在 ${day} 無任何打卡紀錄`,
            status: ANOMALY_STATUS.PENDING,
          });
          created++;
        } else if (!att.clockOut) {
          // 缺少下班卡
          const anomalyKey = `${emp.id}_${day}_${ANOMALY_TYPE.MISSING_CLOCK_OUT}`;
          if (existingSet.has(anomalyKey)) {
            skipped++;
            continue;
          }
          newRecords.push({
            employeeId: emp.id,
            date: day,
            anomalyType: ANOMALY_TYPE.MISSING_CLOCK_OUT,
            severity: 'warning',
            description: `${emp.name} 在 ${day} 缺少下班打卡`,
            status: ANOMALY_STATUS.PENDING,
          });
          created++;
        }
      }
    }

    if (newRecords.length > 0) {
      await this.anomalyRepository.save(newRecords);
    }

    return { created, skipped };
  }
}
