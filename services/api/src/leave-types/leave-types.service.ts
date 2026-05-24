import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LeaveType } from '../leaves/entities/leave-type.entity';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { UpdateLeaveTypeDto } from './dto/update-leave-type.dto';

@Injectable()
export class LeaveTypesService {
  constructor(
    @InjectRepository(LeaveType)
    private readonly repo: Repository<LeaveType>,
  ) {}

  findAll(): Promise<LeaveType[]> {
    return this.repo.find({ order: { createdAt: 'ASC' } });
  }

  async findOne(id: string): Promise<LeaveType> {
    const lt = await this.repo.findOne({ where: { id } });
    if (!lt) throw new NotFoundException('假別不存在');
    return lt;
  }

  create(dto: CreateLeaveTypeDto): Promise<LeaveType> {
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: string, dto: UpdateLeaveTypeDto): Promise<LeaveType> {
    const lt = await this.findOne(id);
    Object.assign(lt, dto);
    return this.repo.save(lt);
  }

  async toggle(id: string): Promise<LeaveType> {
    const lt = await this.findOne(id);
    lt.isActive = !lt.isActive;
    return this.repo.save(lt);
  }
}
