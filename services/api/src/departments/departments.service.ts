import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Department } from './entities/department.entity';
import { Employee } from '../employees/entities/employee.entity';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectRepository(Department)
    private readonly deptRepo: Repository<Department>,
    @InjectRepository(Employee)
    private readonly empRepo: Repository<Employee>,
  ) {}

  async findAll(): Promise<Department[]> {
    return this.deptRepo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.manager', 'm')
      .select(['d', 'm.id', 'm.name'])
      .orderBy('d.createdAt', 'ASC')
      .getMany();
  }

  async findOne(id: string): Promise<Department> {
    const dept = await this.deptRepo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.manager', 'm')
      .select(['d', 'm.id', 'm.name'])
      .where('d.id = :id', { id })
      .getOne();
    if (!dept) throw new NotFoundException('部門不存在');
    return dept;
  }

  async create(dto: CreateDepartmentDto): Promise<Department> {
    let mgr: Employee | null = null;
    if (dto.managerId) {
      mgr = await this.empRepo.findOne({ where: { id: dto.managerId } });
      if (!mgr) throw new NotFoundException('主管員工不存在');
    }
    const dept = this.deptRepo.create(dto);
    const saved = await this.deptRepo.save(dept);

    // 部門主管的主要部門自動設為此部門
    if (mgr) {
      await this.empRepo.update(mgr.id, { departmentId: saved.id });
    }

    return saved;
  }

  async update(id: string, dto: UpdateDepartmentDto): Promise<Department> {
    const dept = await this.findOne(id);
    if (dto.managerId !== undefined) {
      if (dto.managerId) {
        const mgr = await this.empRepo.findOne({ where: { id: dto.managerId } });
        if (!mgr) throw new NotFoundException('主管員工不存在');
        // 部門主管的主要部門自動更新為此部門
        await this.empRepo.update(mgr.id, { departmentId: id });
      }
      // 清除已載入的 manager 關聯物件，避免 TypeORM 儲存時以舊關聯覆蓋 FK 欄位
      dept.managerId = dto.managerId ?? null;
      dept.manager = undefined;
    }
    if (dto.name !== undefined) dept.name = dto.name;
    if (dto.isActive !== undefined) {
      dept.isActive = dto.isActive;
      // 部門停用時，清空部門主管
      if (!dto.isActive) {
        dept.managerId = null;
        dept.manager = undefined;
      }
    }
    return this.deptRepo.save(dept);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    const count = await this.empRepo.count({ where: { departmentId: id } });
    if (count > 0) {
      throw new ConflictException(`有 ${count} 位員工在此部門，無法刪除`);
    }
    await this.deptRepo.delete(id);
  }
}
