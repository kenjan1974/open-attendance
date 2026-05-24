import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OvertimeRequest } from './entities/overtime-request.entity';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalModule } from '../approval/approval.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OvertimeRequestsService } from './overtime-requests.service';
import { OvertimeRequestsController } from './overtime-requests.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([OvertimeRequest, Employee]),
    ApprovalModule,
    NotificationsModule,
  ],
  controllers: [OvertimeRequestsController],
  providers: [OvertimeRequestsService],
  exports: [OvertimeRequestsService],
})
export class OvertimeRequestsModule {}
