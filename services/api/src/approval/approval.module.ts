import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Department } from '../departments/entities/department.entity';
import { CompanySettings } from '../settings/entities/company-settings.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { MakeupRequest } from '../makeup/entities/makeup-request.entity';
import { ApprovalFlowResolver } from './approval-flow.resolver';
import { DeputyResolver } from './deputy.resolver';
import { ApprovalService } from './approval.service';
import { ApprovalController } from './approval.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Employee,
      Department,
      CompanySettings,
      LeaveRequest,
      OvertimeRequest,
      MakeupRequest,
    ]),
  ],
  controllers: [ApprovalController],
  providers: [ApprovalFlowResolver, DeputyResolver, ApprovalService],
  exports: [ApprovalFlowResolver, DeputyResolver, ApprovalService],
})
export class ApprovalModule {}
