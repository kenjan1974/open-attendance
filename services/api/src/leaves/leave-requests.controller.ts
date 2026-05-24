import { Controller, Get, Post, Put, Body, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequestsService } from './leave-requests.service';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestPreviewResponseDto } from './dto/leave-request-preview-response.dto';
import { PreviewLeaveRequestDto } from './dto/preview-leave-request.dto';
import { QueryLeaveRequestDto } from './dto/query-leave-request.dto';
import { ApproveDto } from '../approval/dto/approve.dto';
import { RejectDto } from '../approval/dto/reject.dto';

@ApiTags('leave-requests')
@ApiBearerAuth()
@Controller('leave-requests')
export class LeaveRequestsController {
  constructor(private readonly service: LeaveRequestsService) {}

  @Post()
  @ApiOperation({ summary: '提交請假申請' })
  create(@Body() dto: CreateLeaveRequestDto, @CurrentUser() user: Employee) {
    return this.service.create(dto, user);
  }

  @Post('preview')
  @ApiOperation({ summary: '預覽請假計算結果' })
  preview(
    @Body() dto: PreviewLeaveRequestDto,
    @CurrentUser() user: Employee,
  ): Promise<LeaveRequestPreviewResponseDto> {
    return this.service.preview(dto, user);
  }

  @Get()
  @ApiOperation({ summary: '查詢請假列表' })
  findAll(@Query() query: QueryLeaveRequestDto, @CurrentUser() user: Employee) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: '單筆請假詳情' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    return this.service.findOne(id, user);
  }

  @Put(':id/cancel')
  @ApiOperation({ summary: '撤銷請假（pending 才可）' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    return this.service.cancel(id, user);
  }

  @Post(':id/approve')
  @ApiOperation({ summary: '簽核通過' })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: Employee,
    @Body() dto: ApproveDto,
  ) {
    return this.service.approve(id, user, dto.note);
  }

  @Post(':id/reject')
  @ApiOperation({ summary: '駁回' })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: Employee,
    @Body() dto: RejectDto,
  ) {
    return this.service.reject(id, user, dto.note);
  }
}
