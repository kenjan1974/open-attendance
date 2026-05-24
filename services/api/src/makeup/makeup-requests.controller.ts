import { Controller, Get, Post, Put, Body, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { MakeupRequestsService } from './makeup-requests.service';
import { CreateMakeupRequestDto } from './dto/create-makeup-request.dto';
import { QueryMakeupRequestDto } from './dto/query-makeup-request.dto';
import { ApproveDto } from '../approval/dto/approve.dto';
import { RejectDto } from '../approval/dto/reject.dto';

@ApiTags('makeup-requests')
@ApiBearerAuth()
@Controller('makeup-requests')
export class MakeupRequestsController {
  constructor(private readonly service: MakeupRequestsService) {}

  @Post()
  @ApiOperation({ summary: '提交補卡申請' })
  create(@Body() dto: CreateMakeupRequestDto, @CurrentUser() user: Employee) {
    return this.service.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: '查詢補卡列表' })
  findAll(@Query() query: QueryMakeupRequestDto, @CurrentUser() user: Employee) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: '單筆補卡詳情' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    return this.service.findOne(id, user);
  }

  @Put(':id/cancel')
  @ApiOperation({ summary: '撤銷補卡（pending 才可）' })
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
