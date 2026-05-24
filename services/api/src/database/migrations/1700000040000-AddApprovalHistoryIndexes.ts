import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddApprovalHistoryIndexes1700000040000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_leave_requests_step1_history
        ON leave_requests(step1_approver_id, step1_at DESC, employee_id)
        WHERE step1_status IN ('approved', 'rejected');
      CREATE INDEX IF NOT EXISTS idx_leave_requests_step2_history
        ON leave_requests(step2_approver_id, step2_at DESC, employee_id)
        WHERE step2_status IN ('approved', 'rejected');

      CREATE INDEX IF NOT EXISTS idx_overtime_requests_step1_history
        ON overtime_requests(step1_approver_id, step1_at DESC, employee_id)
        WHERE step1_status IN ('approved', 'rejected');
      CREATE INDEX IF NOT EXISTS idx_overtime_requests_step2_history
        ON overtime_requests(step2_approver_id, step2_at DESC, employee_id)
        WHERE step2_status IN ('approved', 'rejected');

      CREATE INDEX IF NOT EXISTS idx_makeup_requests_step1_history
        ON makeup_requests(step1_approver_id, step1_at DESC, employee_id)
        WHERE step1_status IN ('approved', 'rejected');
      CREATE INDEX IF NOT EXISTS idx_makeup_requests_step2_history
        ON makeup_requests(step2_approver_id, step2_at DESC, employee_id)
        WHERE step2_status IN ('approved', 'rejected');
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_makeup_requests_step2_history;
      DROP INDEX IF EXISTS idx_makeup_requests_step1_history;
      DROP INDEX IF EXISTS idx_overtime_requests_step2_history;
      DROP INDEX IF EXISTS idx_overtime_requests_step1_history;
      DROP INDEX IF EXISTS idx_leave_requests_step2_history;
      DROP INDEX IF EXISTS idx_leave_requests_step1_history;
    `);
  }
}
