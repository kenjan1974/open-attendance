import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  AnnualStatsQueryDto,
  MonthlyReportQueryDto,
  PayrollQueryDto,
} from '../dto/report-query.dto';
import { PayrollCalculationService } from './payroll-calculation.service';
import { ReportQueryService } from './report-query.service';

@Injectable()
export class ExcelExportService {
  constructor(
    private readonly reportQuery: ReportQueryService,
    private readonly payrollCalculation: PayrollCalculationService,
  ) {}

  async exportMonthlyReportExcel(query: MonthlyReportQueryDto): Promise<Buffer> {
    const report = await this.reportQuery.getMonthlyReport(query);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('月出勤報表');

    sheet.columns = [
      { header: '員工編號', key: 'empNo', width: 12 },
      { header: '姓名', key: 'name', width: 12 },
      { header: '部門', key: 'department', width: 14 },
      { header: '應出勤天數', key: 'shouldWorkDays', width: 12 },
      { header: '實際出勤天數', key: 'attendanceDays', width: 14 },
      { header: '缺勤天數', key: 'absentDays', width: 10 },
      { header: '遲到次數', key: 'lateTimes', width: 10 },
      { header: '遲到總分鐘', key: 'lateMinutes', width: 12 },
      { header: '早退次數', key: 'earlyLeaveTimes', width: 10 },
      { header: '早退總分鐘', key: 'earlyLeaveMinutes', width: 12 },
      { header: '外勤天數', key: 'remoteDays', width: 10 },
      { header: '加班時數', key: 'overtimeHours', width: 10 },
      { header: '誤餐費合計', key: 'totalMealAllowance', width: 12 },
      { header: '請假時數', key: 'leaveHours', width: 10 },
      { header: '備註', key: 'remark', width: 12 },
    ];

    sheet.getRow(1).eachCell((cell: ExcelJS.Cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1677FF' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { horizontal: 'center' };
    });

    report.records.forEach((r) => {
      sheet.addRow({
        empNo: r.empNo,
        name: r.name,
        department: r.department ?? '',
        shouldWorkDays: r.shouldWorkDays,
        attendanceDays: r.attendanceDays,
        absentDays: r.absentDays,
        lateTimes: r.lateTimes,
        lateMinutes: r.lateMinutes,
        earlyLeaveTimes: r.earlyLeaveTimes,
        earlyLeaveMinutes: r.earlyLeaveMinutes,
        remoteDays: r.remoteDays,
        overtimeHours: r.overtimeHours,
        totalMealAllowance: r.totalMealAllowance,
        leaveHours: r.leaveHours,
        remark: r.noClockRequired ? '免打卡員工' : '',
      });
    });

    return workbook.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }

  async exportPayrollReportExcel(query: PayrollQueryDto): Promise<Buffer> {
    const report = await this.payrollCalculation.getPayrollReport(query);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('薪資輔助報表');

    sheet.columns = [
      { header: '員工編號', key: 'empNo', width: 12 },
      { header: '姓名', key: 'name', width: 12 },
      { header: '部門', key: 'department', width: 14 },
      { header: '職稱', key: 'position', width: 14 },
      { header: '月薪', key: 'monthlySalary', width: 12 },
      { header: '日薪', key: 'dailySalary', width: 10 },
      { header: '時薪', key: 'hourlyRate', width: 10 },
      { header: '應出勤天數', key: 'shouldWorkDays', width: 12 },
      { header: '實際出勤天數', key: 'actualWorkDays', width: 14 },
      { header: '遲到基數', key: 'lateDeductionUnits', width: 10 },
      { header: '早退基數', key: 'earlyLeaveDeductionUnits', width: 10 },
      { header: '遲到扣薪', key: 'lateDeduction', width: 10 },
      { header: '早退扣薪', key: 'earlyLeaveDeduction', width: 10 },
      { header: '無薪假時數', key: 'unpaidLeaveHours', width: 12 },
      { header: '半薪假時數', key: 'halfPayLeaveHours', width: 12 },
      { header: '全薪假時數', key: 'fullPayLeaveHours', width: 12 },
      { header: '無薪假扣薪', key: 'unpaidLeaveDeduction', width: 12 },
      { header: '半薪假扣薪', key: 'halfPayLeaveDeduction', width: 12 },
      { header: '平日加班時數', key: 'weekdayOvertimeHours', width: 14 },
      { header: '假日加班時數', key: 'weekendOvertimeHours', width: 14 },
      { header: '國定假日加班時數', key: 'holidayOvertimeHours', width: 18 },
      { header: '加班費試算', key: 'overtimePay', width: 12 },
      { header: '誤餐費合計', key: 'totalMealAllowance', width: 12 },
      { header: '實發薪資試算', key: 'estimatedNetSalary', width: 14 },
      { header: '備註', key: 'remark', width: 20 },
    ];

    sheet.getRow(1).eachCell((cell: ExcelJS.Cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF52C41A' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { horizontal: 'center' };
    });

    report.records.forEach((r) => {
      const row = sheet.addRow({
        empNo: r.empNo,
        name: r.name,
        department: r.department ?? '',
        position: r.position ?? '',
        monthlySalary: r.monthlySalary,
        dailySalary: r.dailySalary,
        hourlyRate: r.hourlyRate,
        shouldWorkDays: r.shouldWorkDays,
        actualWorkDays: r.actualWorkDays,
        lateDeductionUnits: r.lateDeductionUnits,
        earlyLeaveDeductionUnits: r.earlyLeaveDeductionUnits,
        lateDeduction: r.lateDeduction,
        earlyLeaveDeduction: r.earlyLeaveDeduction,
        unpaidLeaveHours: r.unpaidLeaveHours,
        halfPayLeaveHours: r.halfPayLeaveHours,
        fullPayLeaveHours: r.fullPayLeaveHours,
        unpaidLeaveDeduction: r.unpaidLeaveDeduction,
        halfPayLeaveDeduction: r.halfPayLeaveDeduction,
        weekdayOvertimeHours: r.weekdayOvertimeHours,
        weekendOvertimeHours: r.weekendOvertimeHours,
        holidayOvertimeHours: r.holidayOvertimeHours,
        overtimePay: r.overtimePay,
        totalMealAllowance: r.totalMealAllowance,
        estimatedNetSalary: r.estimatedNetSalary,
        remark: r.remark,
      });
      if (r.unpaidLeaveHours > 0) {
        row.getCell('unpaidLeaveHours').font = { color: { argb: 'FFFF4D4F' }, bold: true };
      }
      if (r.estimatedNetSalary > 0) {
        row.getCell('estimatedNetSalary').font = { color: { argb: 'FF1677FF' }, bold: true };
      }
    });

    return workbook.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }

  async exportAnnualLeaveRemainingExcel(query: AnnualStatsQueryDto): Promise<Buffer> {
    const report = await this.reportQuery.getAnnualLeaveRemaining(query);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(`${query.year}年度剩餘特休總表`);

    sheet.columns = [
      { header: '員工編號', key: 'empNo', width: 12 },
      { header: '姓名', key: 'name', width: 12 },
      { header: '部門', key: 'department', width: 14 },
      { header: '到職日', key: 'hireDate', width: 12 },
      { header: '年度特休天數', key: 'totalDays', width: 14 },
      { header: '已使用', key: 'usedDays', width: 10 },
      { header: '剩餘天數', key: 'remainingDays', width: 12 },
    ];

    sheet.getRow(1).eachCell((cell: ExcelJS.Cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFA8C16' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { horizontal: 'center' };
    });

    report.records.forEach((r) => {
      const row = sheet.addRow({
        empNo: r.empNo,
        name: r.name,
        department: r.department ?? '',
        hireDate: r.hireDate,
        totalDays: r.totalDays,
        usedDays: r.usedDays,
        remainingDays: r.remainingDays,
      });
      if (r.remainingDays === 0 && r.totalDays > 0) {
        row.getCell('remainingDays').font = { color: { argb: 'FFFF4D4F' }, bold: true };
      }
    });

    sheet.addRow({
      empNo: '',
      name: '合計',
      department: '',
      hireDate: '',
      totalDays: report.summary.totalDays,
      usedDays: report.summary.usedDays,
      remainingDays: report.summary.remainingDays,
    }).font = { bold: true };

    return workbook.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }
}
