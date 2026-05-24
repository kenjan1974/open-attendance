import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { ScheduleAssignment } from './entities/schedule-assignment.entity';
import { SchedulesController } from './schedules.controller';
import { SchedulesService } from './schedules.service';

@Module({
  imports: [TypeOrmModule.forFeature([ScheduleAssignment, Employee, Shift])],
  controllers: [SchedulesController],
  providers: [SchedulesService],
})
export class SchedulesModule {}
