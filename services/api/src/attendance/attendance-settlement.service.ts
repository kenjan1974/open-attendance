import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { WorkCalendarService } from '../calendar/work-calendar.service';
import { ATTENDANCE_STATUS } from './attendance.constants';
import { Attendance } from './entities/attendance.entity';

@Injectable()
export class AttendanceSettlementService {
  private readonly logger = new Logger(AttendanceSettlementService.name);

  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepository: Repository<Attendance>,
    private readonly workCalendar: WorkCalendarService,
  ) {}

  /**
   * 處理每日結束時的未打卡下班記錄。
   * 用於定時排程（Cron job）呼叫。
   */
  async processEndOfDay(dateStr: string): Promise<{ processed: number }> {
    const isNonWork = await this.workCalendar.isNonWorkDay(dateStr);

    const missingClockOuts = await this.attendanceRepository.find({
      where: {
        date: dateStr,
        clockIn: Not(IsNull()),
        clockOut: IsNull(),
      },
    });

    let processed = 0;
    for (const attendance of missingClockOuts) {
      if (!isNonWork) {
        attendance.status = ATTENDANCE_STATUS.MISSING_CLOCK_OUT;
        attendance.remark =
          (attendance.remark ? attendance.remark + '; ' : '') + '系統偵測：未打下班卡';
      }
      await this.attendanceRepository.save(attendance);
      processed++;
    }

    this.logger.log(`每日結算完成（${dateStr}）：處理 ${processed} 筆未打下班卡記錄`);
    return { processed };
  }
}
