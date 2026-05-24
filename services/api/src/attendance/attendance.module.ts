import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attendance } from './entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { AnomalyRecord } from '../anomaly/entities/anomaly-record.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { MakeupRequest } from '../makeup/entities/makeup-request.entity';
import { Department } from '../departments/entities/department.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { AttendanceController } from './attendance.controller';
import { AttendanceClockService } from './attendance-clock.service';
import { AttendanceQueryService } from './attendance-query.service';
import { AttendanceLocationService } from './attendance-location.service';
import { AttendanceSettlementService } from './attendance-settlement.service';
import { GeoFenceService } from './geo-fence.service';
import { AnomalyDetectionService } from './anomaly-detection.service';
import { AttendanceCronService } from './attendance-cron.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { CommonModule } from '../common/common.module';
import { StorageModule } from '../storage/storage.module';
import { CalendarModule } from '../calendar/calendar.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attendance,
      Employee,
      AnomalyRecord,
      LeaveRequest,
      OvertimeRequest,
      MakeupRequest,
      Department,
      Shift,
    ]),
    NotificationsModule,
    CommonModule,
    StorageModule,
    CalendarModule,
    SettingsModule,
  ],
  controllers: [AttendanceController],
  providers: [
    AttendanceClockService,
    AttendanceQueryService,
    AttendanceLocationService,
    AttendanceSettlementService,
    GeoFenceService,
    AnomalyDetectionService,
    AttendanceCronService,
  ],
  exports: [AttendanceClockService, AttendanceQueryService, AttendanceSettlementService],
})
export class AttendanceModule {}
