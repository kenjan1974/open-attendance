import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnomalyRecord } from './entities/anomaly-record.entity';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { Holiday } from '../holidays/entities/holiday.entity';
import { AnomalyController } from './anomaly.controller';
import { AnomalyService } from './anomaly.service';

@Module({
  imports: [TypeOrmModule.forFeature([AnomalyRecord, Attendance, Employee, Holiday])],
  controllers: [AnomalyController],
  providers: [AnomalyService],
  exports: [AnomalyService],
})
export class AnomalyModule {}
