import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveBalance } from '../leaves/entities/leave-balance.entity';
import { LeaveSeniorityRule } from '../leaves/entities/leave-seniority-rule.entity';
import { LeaveType } from '../leaves/entities/leave-type.entity';
import { LeaveBalancesService } from './leave-balances.service';

function createInsertQueryBuilder() {
  return {
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orUpdate: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({}),
  };
}

describe('LeaveBalancesService.generateAnnual', () => {
  let balanceRepo: { createQueryBuilder: jest.Mock };
  let empRepo: { find: jest.Mock };
  let leaveTypeRepo: { findOne: jest.Mock };
  let seniorityRepo: { find: jest.Mock; createQueryBuilder: jest.Mock };
  let insertQb: ReturnType<typeof createInsertQueryBuilder>;
  let service: LeaveBalancesService;

  beforeEach(() => {
    insertQb = createInsertQueryBuilder();
    balanceRepo = { createQueryBuilder: jest.fn().mockReturnValue(insertQb) };
    empRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'emp-001',
          empNo: 'E001',
          name: '王小明',
          hireDate: '2025-07-01',
        },
        {
          id: 'emp-002',
          empNo: 'E002',
          name: '陳小華',
          hireDate: '2023-01-15',
        },
      ]),
    };
    leaveTypeRepo = { findOne: jest.fn().mockResolvedValue({ id: 'annual', name: '特休' }) };
    seniorityRepo = {
      find: jest.fn().mockResolvedValue([
        { seniorityMonthsFrom: 6, seniorityMonthsTo: 12, daysEntitled: 3 },
        { seniorityMonthsFrom: 36, seniorityMonthsTo: 60, daysEntitled: 14 },
      ]),
      createQueryBuilder: jest.fn(),
    };

    service = new LeaveBalancesService(
      balanceRepo as unknown as Repository<LeaveBalance>,
      empRepo as unknown as Repository<Employee>,
      leaveTypeRepo as unknown as Repository<LeaveType>,
      seniorityRepo as unknown as Repository<LeaveSeniorityRule>,
    );
  });

  it('一次載入年資規則並批次 upsert 員工特休額度', async () => {
    const result = await service.generateAnnual(2026);

    expect(result.generated).toBe(2);
    expect(seniorityRepo.find).toHaveBeenCalledTimes(1);
    expect(seniorityRepo.createQueryBuilder).not.toHaveBeenCalled();
    expect(insertQb.values).toHaveBeenCalledWith([
      {
        employeeId: 'emp-001',
        leaveTypeId: 'annual',
        year: 2026,
        totalDays: 3,
        usedDays: 0,
      },
      {
        employeeId: 'emp-002',
        leaveTypeId: 'annual',
        year: 2026,
        totalDays: 14,
        usedDays: 0,
      },
    ]);
    expect(insertQb.execute).toHaveBeenCalledTimes(1);
  });
});
