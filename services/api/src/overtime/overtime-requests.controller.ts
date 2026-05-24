import { Controller, Get, Post, Put, Body, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { OvertimeRequestsService } from './overtime-requests.service';
import { CreateOvertimeRequestDto } from './dto/create-overtime-request.dto';
import { QueryOvertimeRequestDto } from './dto/query-overtime-request.dto';
import { ApproveDto } from '../approval/dto/approve.dto';
import { RejectDto } from '../approval/dto/reject.dto';

@ApiTags('overtime-requests')
@ApiBearerAuth()
@Controller('overtime-requests')
export class OvertimeRequestsController {
  constructor(private readonly service: OvertimeRequestsService) {}

  @Post()
  @ApiOperation({ summary: '提交加班申請' })
  create(@Body() dto: CreateOvertimeRequestDto, @CurrentUser() user: Employee) {
    return this.service.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: '查詢加班列表' })
  findAll(@Query() query: QueryOvertimeRequestDto, @CurrentUser() user: Employee) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: '單筆加班詳情' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    return this.service.findOne(id, user);
  }

  @Put(':id/cancel')
  @ApiOperation({ summary: '撤銷加班（pending 才可）' })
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
