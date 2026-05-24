import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { AnomalyService } from './anomaly.service';
import { QueryAnomalyDto } from './dto/query-anomaly.dto';
import { ResolveAnomalyDto } from './dto/resolve-anomaly.dto';

@ApiTags('anomalies')
@ApiBearerAuth()
@Controller('anomalies')
export class AnomalyController {
  constructor(private readonly anomalyService: AnomalyService) {}

  @Get()
  @Roles(1, 3, 4, 99) // admin, boss
  @ApiOperation({ summary: '異常列表（分頁 + 篩選）' })
  findAll(@Query() query: QueryAnomalyDto) {
    return this.anomalyService.findAll(query);
  }

  @Get('stats')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '異常統計（各類型數量）' })
  getStats(@Query('startDate') startDate?: string, @Query('endDate') endDate?: string) {
    return this.anomalyService.getStats(startDate, endDate);
  }

  @Get(':id')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '異常詳情' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.anomalyService.findOne(id);
  }

  @Patch(':id/resolve')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '處理異常（approve/dismiss/waive）' })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: Employee,
    @Body() dto: ResolveAnomalyDto,
  ) {
    return this.anomalyService.resolve(id, user.id, dto.resolutionType, dto.note);
  }

  @Post('batch-detect')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '批次偵測指定日期區間的出勤異常' })
  async batchDetect(@Body() body: { startDate: string; endDate: string }) {
    if (!body.startDate || !body.endDate) {
      throw new BadRequestException('startDate 和 endDate 為必填');
    }
    return this.anomalyService.batchDetect(body.startDate, body.endDate);
  }
}
