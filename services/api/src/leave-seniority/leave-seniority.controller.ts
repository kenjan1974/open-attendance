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
import { LeaveSeniorityService } from './leave-seniority.service';
import { CreateLeaveSeniorityRuleDto } from './dto/create-leave-seniority-rule.dto';
import { UpdateLeaveSeniorityRuleDto } from './dto/update-leave-seniority-rule.dto';
import { PreviewSeniorityDto } from './dto/preview-seniority.dto';

@ApiTags('leaves')
@ApiBearerAuth()
@Controller('leave-seniority-rules')
export class LeaveSeniorityController {
  constructor(private readonly service: LeaveSeniorityService) {}

  @Get()
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '取得所有年資規則' })
  findAll() {
    return this.service.findAll();
  }

  @Post()
  @Roles(1)
  @ApiOperation({ summary: '建立年資規則' })
  create(@Body() dto: CreateLeaveSeniorityRuleDto) {
    return this.service.create(dto);
  }

  @Post('preview')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '預覽特定年資可享天數' })
  preview(@Body() dto: PreviewSeniorityDto) {
    return this.service.preview(dto);
  }

  @Patch(':id')
  @Roles(1)
  @ApiOperation({ summary: '更新年資規則' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeaveSeniorityRuleDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(1)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刪除年資規則' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
