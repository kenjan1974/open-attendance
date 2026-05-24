import {
  Controller,
  Delete,
  Get,
  Put,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: '取得個人通知列表' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'year', required: false, type: Number })
  @ApiQuery({ name: 'month', required: false, type: Number, description: '1-12' })
  findAll(
    @CurrentUser() user: Employee,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    return this.notificationsService.findByEmployee(
      user.id,
      limit ? parseInt(limit) : 50,
      offset ? parseInt(offset) : 0,
      year ? parseInt(year) : undefined,
      month ? parseInt(month) : undefined,
    );
  }

  @Get('unread-count')
  @ApiOperation({ summary: '取得未讀通知數量' })
  async getUnreadCount(@CurrentUser() user: Employee) {
    const count = await this.notificationsService.getUnreadCount(user.id);
    return { count };
  }

  @Put(':id/read')
  @ApiOperation({ summary: '標記通知為已讀' })
  async markAsRead(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    await this.notificationsService.markAsRead(id, user.id);
    return { success: true };
  }

  @Put('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '全部標記已讀' })
  async markAllRead(@CurrentUser() user: Employee) {
    await this.notificationsService.markAllRead(user.id);
    return { success: true };
  }

  @Delete(':id')
  @ApiOperation({ summary: '刪除通知（同事件所有管道一起刪除）' })
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    await this.notificationsService.deleteByEvent(id, user.id);
    return { success: true };
  }
}
