import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Holiday } from './entities/holiday.entity';
import { CreateHolidayDto } from './dto/create-holiday.dto';
import { UpdateHolidayDto } from './dto/update-holiday.dto';
import { ImportHolidaysDto } from './dto/import-holidays.dto';

@Injectable()
export class HolidaysService {
  constructor(
    @InjectRepository(Holiday)
    private readonly repo: Repository<Holiday>,
  ) {}

  findByYear(year: number): Promise<Holiday[]> {
    return this.repo.find({ where: { year }, order: { date: 'ASC' } });
  }

  async findOne(id: string): Promise<Holiday> {
    const h = await this.repo.findOne({ where: { id } });
    if (!h) throw new NotFoundException('假日不存在');
    return h;
  }

  create(dto: CreateHolidayDto): Promise<Holiday> {
    const year = new Date(dto.date).getFullYear();
    return this.repo.save(this.repo.create({ ...dto, year }));
  }

  async update(id: string, dto: UpdateHolidayDto): Promise<Holiday> {
    const h = await this.findOne(id);
    if (dto.date) {
      (dto as Holiday & { year?: number }).year = new Date(dto.date).getFullYear();
    }
    Object.assign(h, dto);
    return this.repo.save(h);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.repo.delete(id);
  }

  async import(dto: ImportHolidaysDto): Promise<{ imported: number }> {
    const values = dto.holidays.map((h) => ({ ...h, year: dto.year }));

    if (dto.replace) {
      await this.repo.delete({ year: dto.year, type: 'national_holiday' });
      await this.repo.save(values.map((v) => this.repo.create(v)));
    } else {
      await this.repo
        .createQueryBuilder()
        .insert()
        .into(Holiday)
        .values(values)
        .orIgnore()
        .execute();
    }

    return { imported: values.length };
  }
}
