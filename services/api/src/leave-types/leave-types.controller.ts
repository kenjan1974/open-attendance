import { Controller, Get, Post, Patch, Param, Body, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { LeaveTypesService } from './leave-types.service';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { UpdateLeaveTypeDto } from './dto/update-leave-type.dto';

@ApiTags('leaves')
@ApiBearerAuth()
@Controller('leave-types')
export class LeaveTypesController {
  constructor(private readonly service: LeaveTypesService) {}

  @Get()
  @Roles(1, 2, 3, 4, 99)
  @ApiOperation({ summary: '取得所有假別' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @Roles(1, 2, 3, 4, 99)
  @ApiOperation({ summary: '取得單一假別' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(1)
  @ApiOperation({ summary: '建立假別' })
  create(@Body() dto: CreateLeaveTypeDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(1)
  @ApiOperation({ summary: '更新假別' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeaveTypeDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/toggle')
  @Roles(1)
  @ApiOperation({ summary: '切換假別啟用狀態' })
  toggle(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.toggle(id);
  }
}
