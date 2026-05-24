import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { ReportQueryService } from './services/report-query.service';
import { PayrollCalculationService } from './services/payroll-calculation.service';
import { ExcelExportService } from './services/excel-export.service';
import { Attendance } from '../attendance/entities/attendance.entity';
import { Employee } from '../employees/entities/employee.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { LeaveBalance } from '../leaves/entities/leave-balance.entity';
import { Department } from '../departments/entities/department.entity';
import { CalendarModule } from '../calendar/calendar.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attendance,
      Employee,
      Shift,
      LeaveRequest,
      OvertimeRequest,
      LeaveBalance,
      Department,
    ]),
    CalendarModule,
  ],
  controllers: [ReportsController],
  providers: [ReportQueryService, PayrollCalculationService, ExcelExportService, ReportsService],
})
export class ReportsModule {}
