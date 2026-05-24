import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LeaveSeniorityRule } from '../leaves/entities/leave-seniority-rule.entity';
import { CreateLeaveSeniorityRuleDto } from './dto/create-leave-seniority-rule.dto';
import { UpdateLeaveSeniorityRuleDto } from './dto/update-leave-seniority-rule.dto';
import { PreviewSeniorityDto } from './dto/preview-seniority.dto';

@Injectable()
export class LeaveSeniorityService {
  constructor(
    @InjectRepository(LeaveSeniorityRule)
    private readonly repo: Repository<LeaveSeniorityRule>,
  ) {}

  findAll(): Promise<LeaveSeniorityRule[]> {
    return this.repo.find({ order: { seniorityMonthsFrom: 'ASC' } });
  }

  async findOne(id: string): Promise<LeaveSeniorityRule> {
    const rule = await this.repo.findOne({ where: { id } });
    if (!rule) throw new NotFoundException('年資規則不存在');
    return rule;
  }

  create(dto: CreateLeaveSeniorityRuleDto): Promise<LeaveSeniorityRule> {
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: string, dto: UpdateLeaveSeniorityRuleDto): Promise<LeaveSeniorityRule> {
    const rule = await this.findOne(id);
    Object.assign(rule, dto);
    return this.repo.save(rule);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.repo.delete(id);
  }

  async preview(dto: PreviewSeniorityDto): Promise<{ daysEntitled: number }> {
    const { months } = dto;
    const rules = await this.repo
      .createQueryBuilder('r')
      .where('r.seniorityMonthsFrom <= :months', { months })
      .andWhere('(r.seniorityMonthsTo IS NULL OR r.seniorityMonthsTo > :months)', { months })
      .getOne();

    return { daysEntitled: rules ? Number(rules.daysEntitled) : 0 };
  }
}
