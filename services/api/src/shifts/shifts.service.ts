import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Shift } from './entities/shift.entity';
import { Employee } from '../employees/entities/employee.entity';
import { CreateShiftDto } from './dto/create-shift.dto';
import { UpdateShiftDto } from './dto/update-shift.dto';

@Injectable()
export class ShiftsService {
  constructor(
    @InjectRepository(Shift)
    private readonly shiftRepo: Repository<Shift>,
    @InjectRepository(Employee)
    private readonly empRepo: Repository<Employee>,
  ) {}

  findAll(): Promise<Shift[]> {
    return this.shiftRepo.find({ order: { createdAt: 'ASC' } });
  }

  async findOne(id: string): Promise<Shift> {
    const shift = await this.shiftRepo.findOne({ where: { id } });
    if (!shift) throw new NotFoundException('班別不存在');
    return shift;
  }

  create(dto: CreateShiftDto): Promise<Shift> {
    const shift = this.shiftRepo.create(dto);
    return this.shiftRepo.save(shift);
  }

  async update(id: string, dto: UpdateShiftDto): Promise<Shift> {
    const shift = await this.findOne(id);
    Object.assign(shift, dto);
    return this.shiftRepo.save(shift);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    const count = await this.empRepo.count({ where: { shiftId: id } });
    if (count > 0) {
      throw new ConflictException(`有 ${count} 位員工使用此班別，無法刪除`);
    }
    await this.shiftRepo.delete(id);
  }
}
