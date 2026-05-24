import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { QuerySchedulesDto } from './dto/query-schedules.dto';
import { UpsertScheduleDto } from './dto/upsert-schedule.dto';
import { ScheduleAssignment } from './entities/schedule-assignment.entity';

@Injectable()
export class SchedulesService {
  constructor(
    @InjectRepository(ScheduleAssignment)
    private readonly repo: Repository<ScheduleAssignment>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    @InjectRepository(Shift)
    private readonly shiftRepo: Repository<Shift>,
  ) {}

  async findMonthly(query: QuerySchedulesDto): Promise<ScheduleAssignment[]> {
    const startDate = `${query.year}-${String(query.month).padStart(2, '0')}-01`;
    const endDate = new Date(query.year, query.month, 0).toISOString().slice(0, 10);

    const qb = this.repo
      .createQueryBuilder('schedule')
      .leftJoinAndSelect('schedule.employee', 'employee')
      .leftJoinAndSelect('employee.department', 'department')
      .leftJoinAndSelect('schedule.shift', 'shift')
      .where('schedule.date BETWEEN :startDate AND :endDate', { startDate, endDate })
      .orderBy('schedule.date', 'ASC')
      .addOrderBy('employee.empNo', 'ASC');

    if (query.departmentId) {
      qb.andWhere('employee.departmentId = :departmentId', { departmentId: query.departmentId });
    }

    return qb.getMany();
  }

  async upsert(dto: UpsertScheduleDto): Promise<ScheduleAssignment> {
    await this.assertEmployeeAndShift(dto.employeeId, dto.shiftId);

    let assignment = await this.repo.findOne({
      where: { employeeId: dto.employeeId, date: dto.date },
    });

    if (!assignment) {
      assignment = this.repo.create({ employeeId: dto.employeeId, date: dto.date });
    }

    assignment.shiftId = dto.shiftId;
    assignment.note = dto.note ?? null;
    return this.repo.save(assignment);
  }

  async remove(id: string): Promise<void> {
    const assignment = await this.repo.findOne({ where: { id } });
    if (!assignment) throw new NotFoundException('排班不存在');
    await this.repo.delete(id);
  }

  private async assertEmployeeAndShift(employeeId: string, shiftId: string): Promise<void> {
    const [employee, shift] = await Promise.all([
      this.employeeRepo.findOne({ where: { id: employeeId, status: 'active' } }),
      this.shiftRepo.findOne({ where: { id: shiftId } }),
    ]);

    if (!employee) throw new NotFoundException('員工不存在或已停用');
    if (!shift) throw new NotFoundException('班別不存在');
  }
}
