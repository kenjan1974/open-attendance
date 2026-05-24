import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';

import { Employee } from './entities/employee.entity';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(Employee)
    private readonly repo: Repository<Employee>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: QueryEmployeesDto): Promise<{
    data: Employee[];
    meta: { total: number; page: number; limit: number };
  }> {
    const { page = 1, limit = 20, search, departmentId, status, role } = query;

    const qb = this.repo
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.department', 'department')
      .leftJoinAndSelect('e.shift', 'shift');

    if (search) {
      qb.andWhere('(e.name ILIKE :search OR e.empNo ILIKE :search)', {
        search: `%${search}%`,
      });
    }

    if (departmentId) {
      qb.andWhere('e.departmentId = :departmentId', { departmentId });
    }

    if (status) {
      qb.andWhere('e.status = :status', { status });
    }

    if (role !== undefined) {
      qb.andWhere('e.role = :role', { role });
    }

    qb.orderBy('e.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [employees, total] = await qb.getManyAndCount();

    return {
      data: employees,
      meta: { total, page, limit },
    };
  }

  async findOne(id: string): Promise<Employee> {
    const employee = await this.repo.findOne({
      where: { id },
      relations: ['department', 'shift'],
    });

    if (!employee) {
      throw new NotFoundException('員工不存在');
    }

    return employee;
  }

  async create(dto: CreateEmployeeDto): Promise<Employee> {
    const existingByEmpNo = await this.repo.findOne({
      where: { empNo: dto.empNo },
    });
    if (existingByEmpNo) {
      throw new ConflictException('員工編號已存在');
    }

    if (dto.email) {
      const existingByEmail = await this.repo.findOne({
        where: { email: dto.email },
      });
      if (existingByEmail) {
        throw new ConflictException('電子郵件已被使用');
      }
    }

    let passwordHash: string | null = null;
    if (dto.password) {
      passwordHash = await bcrypt.hash(dto.password, 10);
    }

    const employee = this.repo.create({
      empNo: dto.empNo,
      name: dto.name,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      departmentId: dto.departmentId ?? null,
      position: dto.position ?? null,
      hireDate: dto.hireDate,
      shiftId: dto.shiftId ?? null,
      role: dto.role ?? 2,
      isTopManager: dto.isTopManager ?? false,
      noClockRequired: dto.noClockRequired ?? false,
      deputyId: dto.deputyId ?? null,
      monthlySalary: dto.monthlySalary != null ? String(dto.monthlySalary) : null,
      passwordHash,
    });

    const saved = await this.repo.save(employee);

    // Remove passwordHash from returned object
    const result = { ...saved };
    delete (result as Partial<Employee>).passwordHash;
    return result as Employee;
  }

  async update(id: string, dto: UpdateEmployeeDto): Promise<Employee> {
    const employee = await this.findOne(id);

    if (dto.empNo && dto.empNo !== employee.empNo) {
      const existing = await this.repo.findOne({ where: { empNo: dto.empNo } });
      if (existing) {
        throw new ConflictException('員工編號已存在');
      }
    }

    const { monthlySalary: salary, ...rest } = dto;
    Object.assign(employee, rest);

    if (salary !== undefined) {
      employee.monthlySalary = salary === null ? null : String(salary);
    }

    // 清除已載入的關聯物件，避免 TypeORM 儲存時以舊關聯覆蓋 FK 欄位
    if (dto.departmentId !== undefined) {
      delete (employee as Partial<Employee>).department;
    }
    if (dto.shiftId !== undefined) {
      delete (employee as Partial<Employee>).shift;
    }

    return this.repo.save(employee);
  }

  async deactivate(id: string, currentEmployeeId: string): Promise<Employee> {
    if (id === currentEmployeeId) {
      throw new ForbiddenException('不能停用自己的帳號');
    }

    const employee = await this.findOne(id);
    employee.status = 'inactive';
    employee.departmentId = null;
    delete (employee as Partial<Employee>).department;
    return this.repo.save(employee);
  }

  async activate(id: string): Promise<Employee> {
    const employee = await this.findOne(id);
    employee.status = 'active';
    return this.repo.save(employee);
  }

  async setDeputy(id: string, deputyId: string): Promise<Employee> {
    const employee = await this.findOne(id);
    if (deputyId === id) {
      throw new ConflictException('不能指定自己為代理人');
    }
    // 確認代理人存在
    await this.findOne(deputyId);
    employee.deputyId = deputyId;
    delete (employee as Partial<Employee>).deputy;
    return this.repo.save(employee);
  }

  async removeDeputy(id: string): Promise<Employee> {
    const employee = await this.findOne(id);
    employee.deputyId = null;
    delete (employee as Partial<Employee>).deputy;
    return this.repo.save(employee);
  }
}
