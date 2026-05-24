import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ReportsService } from './reports.service';
import {
  DailyOverviewQueryDto,
  MonthlyReportQueryDto,
  PayrollQueryDto,
  AnnualStatsQueryDto,
  CustomRangeQueryDto,
} from './dto/report-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 3, 4, 99)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('daily-overview')
  @ApiOperation({ summary: '每日出勤總覽', description: '取得指定日期（預設今日）全員出勤狀況' })
  @ApiResponse({ status: 200, description: '每日出勤總覽資料' })
  getDailyOverview(@Query() query: DailyOverviewQueryDto) {
    return this.reportsService.getDailyOverview(query);
  }

  @Get('monthly')
  @ApiOperation({ summary: '月出勤報表', description: '取得指定年月所有員工出勤統計' })
  @ApiResponse({ status: 200, description: '月出勤報表資料' })
  getMonthlyReport(@Query() query: MonthlyReportQueryDto) {
    return this.reportsService.getMonthlyReport(query);
  }

  @Get('monthly/export')
  @ApiOperation({ summary: '匯出月出勤報表 Excel' })
  async exportMonthlyReport(@Query() query: MonthlyReportQueryDto, @Res() res: Response) {
    const buffer = await this.reportsService.exportMonthlyReportExcel(query);
    const filename = encodeURIComponent(`月出勤報表_${query.year}年${query.month}月.xlsx`);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${filename}`);
    res.send(buffer);
  }

  @Get('payroll')
  @ApiOperation({ summary: '薪資輔助報表', description: '取得指定年月薪資計算所需欄位' })
  @ApiResponse({ status: 200, description: '薪資輔助報表資料' })
  getPayrollReport(@Query() query: PayrollQueryDto) {
    return this.reportsService.getPayrollReport(query);
  }

  @Get('payroll/export')
  @ApiOperation({ summary: '匯出薪資輔助報表 Excel' })
  async exportPayrollReport(@Query() query: PayrollQueryDto, @Res() res: Response) {
    const buffer = await this.reportsService.exportPayrollReportExcel(query);
    const filename = encodeURIComponent(`薪資輔助報表_${query.year}年${query.month}月.xlsx`);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${filename}`);
    res.send(buffer);
  }

  @Get('annual')
  @ApiOperation({ summary: '年度統計', description: '特休使用率、各部門出勤率' })
  @ApiResponse({ status: 200, description: '年度統計資料' })
  getAnnualStats(@Query() query: AnnualStatsQueryDto) {
    return this.reportsService.getAnnualStats(query);
  }

  @Get('custom-range')
  @ApiOperation({ summary: '自訂區間報表', description: '自訂日期範圍出勤統計' })
  @ApiResponse({ status: 200, description: '自訂區間報表資料' })
  getCustomRangeReport(@Query() query: CustomRangeQueryDto) {
    return this.reportsService.getCustomRangeReport(query);
  }

  @Get('annual-leave-remaining')
  @ApiOperation({
    summary: '年度剩餘特休總表',
    description: '依年度列出所有人員剩餘特休天數',
  })
  @ApiResponse({ status: 200, description: '年度剩餘特休總表資料' })
  getAnnualLeaveRemaining(@Query() query: AnnualStatsQueryDto) {
    return this.reportsService.getAnnualLeaveRemaining(query);
  }

  @Get('annual-leave-remaining/export')
  @ApiOperation({ summary: '匯出年度剩餘特休總表 Excel' })
  async exportAnnualLeaveRemaining(@Query() query: AnnualStatsQueryDto, @Res() res: Response) {
    const buffer = await this.reportsService.exportAnnualLeaveRemainingExcel(query);
    const filename = encodeURIComponent(`年度剩餘特休總表_${query.year}年.xlsx`);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${filename}`);
    res.send(buffer);
  }
}
