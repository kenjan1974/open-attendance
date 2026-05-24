import { DataSource, Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { LeaveRequest } from '../leaves/entities/leave-request.entity';
import { OvertimeRequest } from '../overtime/entities/overtime-request.entity';
import { MakeupRequest } from '../makeup/entities/makeup-request.entity';
import { DeputyResolver } from './deputy.resolver';
import { ApprovalService } from './approval.service';

function createService(query: jest.Mock): ApprovalService {
  return new ApprovalService(
    { query } as unknown as DataSource,
    {} as DeputyResolver,
    {} as Repository<LeaveRequest>,
    {} as Repository<OvertimeRequest>,
    {} as Repository<MakeupRequest>,
    {} as Repository<Employee>,
  );
}

describe('ApprovalService.getApprovalHistory', () => {
  it('以簽核動作時間查詢指定表單種類、申請人與分頁', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'overtime-001',
          requestType: 'overtime',
          employeeId: 'employee-001',
          employeeName: '王小明',
          currentStep: 2,
          approvalStatus: 'approved',
          actedAt: '2026-01-05T04:00:00.000Z',
          createdAt: '2026-01-04T04:00:00.000Z',
          summary: 'weekday 加班 2026-01-05 19:00:00~21:00:00',
        },
      ])
      .mockResolvedValueOnce([{ total: 1 }]);
    const service = createService(query);

    const result = await service.getApprovalHistory('approver-001', {
      year: 2026,
      requestType: 'overtime',
      applicantId: 'employee-001',
      page: 2,
      limit: 10,
    });

    expect(result.meta).toEqual({ total: 1, page: 2, limit: 10 });
    expect(result.data).toEqual([
      {
        id: 'overtime-001',
        requestType: 'overtime',
        employeeId: 'employee-001',
        employeeName: '王小明',
        currentStep: 2,
        approvalStatus: 'approved',
        actedAt: new Date('2026-01-05T04:00:00.000Z'),
        createdAt: new Date('2026-01-04T04:00:00.000Z'),
        summary: 'weekday 加班 2026-01-05 19:00:00~21:00:00',
      },
    ]);

    const [dataSql, dataParams] = query.mock.calls[0] as [string, unknown[]];
    const [countSql, countParams] = query.mock.calls[1] as [string, unknown[]];
    expect(dataSql).toContain('FROM overtime_requests ot');
    expect(dataSql).not.toContain('FROM leave_requests lr');
    expect(dataSql).not.toContain('FROM makeup_requests mr');
    expect(dataSql).toContain('ot.employee_id = $4::uuid');
    expect(dataSql).toContain('LIMIT $5 OFFSET $6');
    expect(countSql).toContain('COUNT(*)::int AS total');
    expect(dataParams).toEqual([
      'approver-001',
      '2026-01-01T00:00:00+08:00',
      '2027-01-01T00:00:00+08:00',
      'employee-001',
      10,
      10,
    ]);
    expect(countParams).toEqual([
      'approver-001',
      '2026-01-01T00:00:00+08:00',
      '2027-01-01T00:00:00+08:00',
      'employee-001',
    ]);
  });
});

describe('ApprovalService.getApprovalHistoryApplicants', () => {
  it('只從目前使用者的已簽核歷史彙整申請人候選', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      { id: 'employee-001', employeeNo: 'EMP001', name: '王小明' },
      { id: 'employee-002', employeeNo: 'EMP002', name: '李小華' },
    ]);
    const service = createService(query);

    const result = await service.getApprovalHistoryApplicants('approver-001', {
      year: 2026,
      requestType: 'leave',
    });

    expect(result).toEqual([
      { id: 'employee-001', employeeNo: 'EMP001', name: '王小明' },
      { id: 'employee-002', employeeNo: 'EMP002', name: '李小華' },
    ]);

    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('FROM leave_requests lr');
    expect(sql).not.toContain('FROM overtime_requests ot');
    expect(sql).not.toContain('FROM makeup_requests mr');
    expect(sql).toContain('lr.step1_approver_id = $1::uuid');
    expect(sql).toContain('GROUP BY employee_id');
    expect(params).toEqual([
      'approver-001',
      '2026-01-01T00:00:00+08:00',
      '2027-01-01T00:00:00+08:00',
    ]);
  });
});
