import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBearerAuth } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Employee } from './entities/employee.entity';
import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';

@ApiTags('employees')
@ApiBearerAuth()
@Controller('employees')
export class EmployeesController {
  constructor(private readonly service: EmployeesService) {}

  @Get()
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '取得員工列表' })
  @ApiResponse({ status: 200, description: '成功回傳員工列表（含分頁）' })
  findAll(@Query() query: QueryEmployeesDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '取得單一員工' })
  @ApiResponse({ status: 200, description: '成功回傳員工資料' })
  @ApiResponse({ status: 404, description: '員工不存在' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(1)
  @ApiOperation({ summary: '建立員工' })
  @ApiResponse({ status: 201, description: '員工建立成功' })
  @ApiResponse({ status: 409, description: '員工編號或電子郵件已存在' })
  create(@Body() dto: CreateEmployeeDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(1)
  @ApiOperation({ summary: '更新員工資料' })
  @ApiResponse({ status: 200, description: '員工資料更新成功' })
  @ApiResponse({ status: 404, description: '員工不存在' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEmployeeDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/deactivate')
  @Roles(1)
  @ApiOperation({ summary: '停用員工帳號' })
  @ApiResponse({ status: 200, description: '員工已停用' })
  @ApiResponse({ status: 403, description: '不能停用自己的帳號' })
  @ApiResponse({ status: 404, description: '員工不存在' })
  deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: Employee) {
    return this.service.deactivate(id, user.id);
  }

  @Patch(':id/activate')
  @Roles(1)
  @ApiOperation({ summary: '重新啟用員工帳號' })
  @ApiResponse({ status: 200, description: '員工已啟用' })
  @ApiResponse({ status: 404, description: '員工不存在' })
  activate(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.activate(id);
  }

  @Put(':id/deputy')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '設定代理人' })
  setDeputy(@Param('id', ParseUUIDPipe) id: string, @Body() body: { deputyId: string }) {
    return this.service.setDeputy(id, body.deputyId);
  }

  @Delete(':id/deputy')
  @Roles(1, 3, 4, 99)
  @ApiOperation({ summary: '移除代理人' })
  removeDeputy(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.removeDeputy(id);
  }
}
