import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { ShiftsService } from './shifts.service';
import { CreateShiftDto } from './dto/create-shift.dto';
import { UpdateShiftDto } from './dto/update-shift.dto';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('shifts')
export class ShiftsController {
  constructor(private readonly service: ShiftsService) {}

  @Get()
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '取得所有班別' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '取得單一班別' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(1)
  @ApiOperation({ summary: '建立班別' })
  create(@Body() dto: CreateShiftDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(1)
  @ApiOperation({ summary: '更新班別' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateShiftDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(1)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刪除班別' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
