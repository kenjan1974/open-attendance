import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MakeupRequest } from './entities/makeup-request.entity';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalModule } from '../approval/approval.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { MakeupRequestsService } from './makeup-requests.service';
import { MakeupRequestsController } from './makeup-requests.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([MakeupRequest, Attendance, Employee]),
    ApprovalModule,
    NotificationsModule,
  ],
  controllers: [MakeupRequestsController],
  providers: [MakeupRequestsService],
  exports: [MakeupRequestsService],
})
export class MakeupRequestsModule {}
