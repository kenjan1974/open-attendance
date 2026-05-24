import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { ApprovalService } from './approval.service';
import {
  QueryApprovalHistoryApplicantsDto,
  QueryApprovalHistoryDto,
} from './dto/query-approval-history.dto';

@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get('pending')
  @ApiOperation({ summary: '取得待簽核項目；admin/boss 回傳全系統，其他人只回傳指定給自己的' })
  getPending(@CurrentUser() user: Employee) {
    if (user.role === 1 || user.role === 99) {
      return this.approvalService.getAllPendingApprovals();
    }
    return this.approvalService.getPendingApprovals(user.id);
  }

  @Get('history/applicants')
  @ApiOperation({ summary: '取得已簽核歷史申請人篩選候選' })
  getHistoryApplicants(
    @CurrentUser() user: Employee,
    @Query() query: QueryApprovalHistoryApplicantsDto,
  ) {
    return this.approvalService.getApprovalHistoryApplicants(user.id, query);
  }

  @Get('history')
  @ApiOperation({ summary: '取得已簽核歷史（支援年度、表單種類、申請人篩選與分頁）' })
  getHistory(@CurrentUser() user: Employee, @Query() query: QueryApprovalHistoryDto) {
    return this.approvalService.getApprovalHistory(user.id, query);
  }
}
