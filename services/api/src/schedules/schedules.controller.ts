import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { QuerySchedulesDto } from './dto/query-schedules.dto';
import { UpsertScheduleDto } from './dto/upsert-schedule.dto';
import { SchedulesService } from './schedules.service';

@ApiTags('schedules')
@ApiBearerAuth()
@Controller('schedules')
export class SchedulesController {
  constructor(private readonly service: SchedulesService) {}

  @Get()
  @Roles(1, 3, 99)
  @ApiOperation({ summary: '查詢月排班' })
  findMonthly(@Query() query: QuerySchedulesDto) {
    return this.service.findMonthly(query);
  }

  @Put()
  @Roles(1)
  @ApiOperation({ summary: '新增或更新單日排班' })
  upsert(@Body() dto: UpsertScheduleDto) {
    return this.service.upsert(dto);
  }

  @Delete(':id')
  @Roles(1)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刪除排班' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
