import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveRequest } from './entities/leave-request.entity';
import { LeaveType } from './entities/leave-type.entity';
import { LeaveBalance } from './entities/leave-balance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalModule } from '../approval/approval.module';
import { CalendarModule } from '../calendar/calendar.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { LeaveCalculationService } from './leave-calculation.service';
import { LeaveRequestsService } from './leave-requests.service';
import { LeaveRequestsController } from './leave-requests.controller';
import { LeaveUploadController } from './leave-upload.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([LeaveRequest, LeaveType, LeaveBalance, Employee]),
    ApprovalModule,
    CalendarModule,
    NotificationsModule,
    StorageModule,
  ],
  controllers: [LeaveRequestsController, LeaveUploadController],
  providers: [LeaveRequestsService, LeaveCalculationService],
  exports: [LeaveRequestsService],
})
export class LeaveRequestsModule {}
