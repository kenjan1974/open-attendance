import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveBalance } from '../leaves/entities/leave-balance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveType } from '../leaves/entities/leave-type.entity';
import { LeaveSeniorityRule } from '../leaves/entities/leave-seniority-rule.entity';
import { LeaveBalancesService } from './leave-balances.service';
import { LeaveBalancesController } from './leave-balances.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LeaveBalance, Employee, LeaveType, LeaveSeniorityRule])],
  controllers: [LeaveBalancesController],
  providers: [LeaveBalancesService],
})
export class LeaveBalancesModule {}
