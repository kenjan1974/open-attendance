import {
  Controller,
  Get,
  Put,
  Post,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveBalancesService } from './leave-balances.service';
import { QueryLeaveBalancesDto } from './dto/query-leave-balances.dto';
import { UpdateLeaveBalanceDto } from './dto/update-leave-balance.dto';
import { InitializeLeaveBalancesDto } from './dto/initialize-leave-balances.dto';
import { GenerateAnnualLeaveDto } from './dto/generate-annual-leave.dto';

@ApiTags('leaves')
@ApiBearerAuth()
@Controller('leave-balances')
export class LeaveBalancesController {
  constructor(private readonly service: LeaveBalancesService) {}

  @Get()
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '查詢假期額度（管理員）' })
  findAll(@Query() query: QueryLeaveBalancesDto) {
    return this.service.findAll(query);
  }

  @Get('me')
  @Roles(1, 2, 3, 4, 99)
  @ApiOperation({ summary: '查詢本人假期餘額（員工）' })
  @ApiQuery({ name: 'year', required: false, type: Number, description: '年度，預設當年' })
  findMine(
    @CurrentUser() user: Employee,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
  ) {
    return this.service.findByEmployee(user.id, year ?? new Date().getFullYear());
  }

  @Put(':id')
  @Roles(1)
  @ApiOperation({ summary: '手動調整核給天數' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeaveBalanceDto) {
    return this.service.update(id, dto);
  }

  @Post('initialize')
  @Roles(1)
  @ApiOperation({ summary: '批次初始化特休額度（以執行當下日期計算年資）' })
  initialize(@Body() dto: InitializeLeaveBalancesDto) {
    return this.service.initialize(dto.year);
  }

  @Post('generate-annual')
  @Roles(1, 3, 4, 99)
  @ApiOperation({
    summary: '年底預先生成下一年度特休額度',
    description: `
依勞基法從優原則，以「目標年度 1 月 1 日」為年資基準日，
批次計算所有在職員工屆時的年資月數，對應年資特休規則後寫入假期額度。

**從優原則（對員工有利）**：
若基準日當月尚未到達員工的到職週年日（日數不足），
標準計算應扣除 1 個月，但從優不扣，直接以整月計算。

範例：到職日 2021-01-15，基準日 2024-01-01
- 標準：35 個月 → 適用 24-36 月規則 → 10 天
- 從優：36 個月 → 適用 36-60 月規則 → 14 天 ✓

回傳每位員工的計算詳情供管理者確認。`,
  })
  @ApiResponse({
    status: 201,
    description: '成功生成，回傳年度、生成人數與每位員工的計算明細',
    schema: {
      example: {
        success: true,
        data: {
          year: 2027,
          generated: 3,
          details: [
            {
              employeeId: 'uuid',
              empNo: 'EMP001',
              employeeName: '王小明',
              hireDate: '2021-01-15',
              seniorityMonths: 72,
              daysEntitled: 15,
            },
          ],
        },
      },
    },
  })
  generateAnnual(@Body() dto: GenerateAnnualLeaveDto) {
    return this.service.generateAnnual(dto.year);
  }
}
