import { Injectable } from '@nestjs/common';
import {
  AnnualStatsQueryDto,
  CustomRangeQueryDto,
  DailyOverviewQueryDto,
  MonthlyReportQueryDto,
  PayrollQueryDto,
} from './dto/report-query.dto';
import { ExcelExportService } from './services/excel-export.service';
import { PayrollCalculationService } from './services/payroll-calculation.service';
import { ReportQueryService } from './services/report-query.service';

/**
 * Facade：保留原有 API，內部委派至 ReportQueryService / PayrollCalculationService / ExcelExportService。
 */
@Injectable()
export class ReportsService {
  constructor(
    private readonly reportQuery: ReportQueryService,
    private readonly payrollCalculation: PayrollCalculationService,
    private readonly excelExport: ExcelExportService,
  ) {}

  getDailyOverview(query: DailyOverviewQueryDto) {
    return this.reportQuery.getDailyOverview(query);
  }

  getMonthlyReport(query: MonthlyReportQueryDto) {
    return this.reportQuery.getMonthlyReport(query);
  }

  getPayrollReport(query: PayrollQueryDto) {
    return this.payrollCalculation.getPayrollReport(query);
  }

  getAnnualStats(query: AnnualStatsQueryDto) {
    return this.reportQuery.getAnnualStats(query);
  }

  getAnnualLeaveRemaining(query: AnnualStatsQueryDto) {
    return this.reportQuery.getAnnualLeaveRemaining(query);
  }

  getCustomRangeReport(query: CustomRangeQueryDto) {
    return this.reportQuery.getCustomRangeReport(query);
  }

  exportMonthlyReportExcel(query: MonthlyReportQueryDto): Promise<Buffer> {
    return this.excelExport.exportMonthlyReportExcel(query);
  }

  exportPayrollReportExcel(query: PayrollQueryDto): Promise<Buffer> {
    return this.excelExport.exportPayrollReportExcel(query);
  }

  exportAnnualLeaveRemainingExcel(query: AnnualStatsQueryDto): Promise<Buffer> {
    return this.excelExport.exportAnnualLeaveRemainingExcel(query);
  }
}
