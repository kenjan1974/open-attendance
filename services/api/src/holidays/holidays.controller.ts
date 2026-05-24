import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { HolidaysService } from './holidays.service';
import { CreateHolidayDto } from './dto/create-holiday.dto';
import { UpdateHolidayDto } from './dto/update-holiday.dto';
import { ImportHolidaysDto } from './dto/import-holidays.dto';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('holidays')
export class HolidaysController {
  constructor(private readonly service: HolidaysService) {}

  @Get()
  @Roles(1, 2, 3, 4, 99)
  @ApiOperation({ summary: '依年度查詢假日（year 必填）' })
  @ApiQuery({ name: 'year', required: true, type: Number })
  findByYear(@Query('year') year?: string) {
    if (!year) throw new BadRequestException('year 參數為必填');
    const y = parseInt(year, 10);
    if (isNaN(y)) throw new BadRequestException('year 必須為數字');
    return this.service.findByYear(y);
  }

  @Post()
  @Roles(1)
  @ApiOperation({ summary: '新增假日' })
  create(@Body() dto: CreateHolidayDto) {
    return this.service.create(dto);
  }

  @Post('import')
  @Roles(1)
  @ApiOperation({ summary: '批次匯入假日' })
  import(@Body() dto: ImportHolidaysDto) {
    return this.service.import(dto);
  }

  @Patch(':id')
  @Roles(1)
  @ApiOperation({ summary: '更新假日' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateHolidayDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(1)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刪除假日' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
