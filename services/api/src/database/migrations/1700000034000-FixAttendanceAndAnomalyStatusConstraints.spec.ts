import { QueryRunner } from 'typeorm';
import { ANOMALY_STATUS_VALUES, ANOMALY_TYPE_VALUES } from '../../anomaly/anomaly.constants';
import { ATTENDANCE_STATUS_VALUES } from '../../attendance/attendance.constants';
import { FixAttendanceAndAnomalyStatusConstraints1700000034000 } from './1700000034000-FixAttendanceAndAnomalyStatusConstraints';

describe('FixAttendanceAndAnomalyStatusConstraints1700000034000', () => {
  it('up migration 使用集中常數重建 attendance 與 anomaly constraints', async () => {
    const executedSql: string[] = [];
    const queryRunner = {
      query: jest.fn(async (sql: string) => {
        executedSql.push(sql);
      }),
    } as unknown as QueryRunner;

    await new FixAttendanceAndAnomalyStatusConstraints1700000034000().up(queryRunner);

    const sql = executedSql.join('\n');
    for (const status of ATTENDANCE_STATUS_VALUES) {
      expect(sql).toContain(`'${status}'`);
    }
    for (const type of ANOMALY_TYPE_VALUES) {
      expect(sql).toContain(`'${type}'`);
    }
    for (const status of ANOMALY_STATUS_VALUES) {
      expect(sql).toContain(`'${status}'`);
    }
  });
});
