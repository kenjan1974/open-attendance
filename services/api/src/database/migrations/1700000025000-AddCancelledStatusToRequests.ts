import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCancelledStatusToRequests1700000025000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 更新三種申請單的 overall_status check constraint，加入 'cancelled'
    await queryRunner.query(`
      -- leave_requests
      ALTER TABLE leave_requests DROP CONSTRAINT IF EXISTS leave_requests_overall_status_check;
      ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_overall_status_check
        CHECK (overall_status IN ('pending', 'approved', 'rejected', 'cancelled'));

      -- overtime_requests
      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_overall_status_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_overall_status_check
        CHECK (overall_status IN ('pending', 'approved', 'rejected', 'cancelled'));

      -- makeup_requests
      ALTER TABLE makeup_requests DROP CONSTRAINT IF EXISTS makeup_requests_overall_status_check;
      ALTER TABLE makeup_requests ADD CONSTRAINT makeup_requests_overall_status_check
        CHECK (overall_status IN ('pending', 'approved', 'rejected', 'cancelled'));

      -- step status 也加入 cancelled
      ALTER TABLE leave_requests DROP CONSTRAINT IF EXISTS leave_requests_step1_status_check;
      ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_step1_status_check
        CHECK (step1_status IN ('pending', 'approved', 'rejected', 'cancelled'));
      ALTER TABLE leave_requests DROP CONSTRAINT IF EXISTS leave_requests_step2_status_check;
      ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_step2_status_check
        CHECK (step2_status IN ('pending', 'approved', 'rejected', 'cancelled'));

      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_step1_status_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_step1_status_check
        CHECK (step1_status IN ('pending', 'approved', 'rejected', 'cancelled'));
      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_step2_status_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_step2_status_check
        CHECK (step2_status IN ('pending', 'approved', 'rejected', 'cancelled'));

      ALTER TABLE makeup_requests DROP CONSTRAINT IF EXISTS makeup_requests_step1_status_check;
      ALTER TABLE makeup_requests ADD CONSTRAINT makeup_requests_step1_status_check
        CHECK (step1_status IN ('pending', 'approved', 'rejected', 'cancelled'));
      ALTER TABLE makeup_requests DROP CONSTRAINT IF EXISTS makeup_requests_step2_status_check;
      ALTER TABLE makeup_requests ADD CONSTRAINT makeup_requests_step2_status_check
        CHECK (step2_status IN ('pending', 'approved', 'rejected', 'cancelled'));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Revert to original constraints (without 'cancelled')
      ALTER TABLE leave_requests DROP CONSTRAINT IF EXISTS leave_requests_overall_status_check;
      ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_overall_status_check
        CHECK (overall_status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE leave_requests DROP CONSTRAINT IF EXISTS leave_requests_step1_status_check;
      ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_step1_status_check
        CHECK (step1_status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE leave_requests DROP CONSTRAINT IF EXISTS leave_requests_step2_status_check;
      ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_step2_status_check
        CHECK (step2_status IN ('pending', 'approved', 'rejected'));

      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_overall_status_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_overall_status_check
        CHECK (overall_status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_step1_status_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_step1_status_check
        CHECK (step1_status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_step2_status_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_step2_status_check
        CHECK (step2_status IN ('pending', 'approved', 'rejected'));

      ALTER TABLE makeup_requests DROP CONSTRAINT IF EXISTS makeup_requests_overall_status_check;
      ALTER TABLE makeup_requests ADD CONSTRAINT makeup_requests_overall_status_check
        CHECK (overall_status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE makeup_requests DROP CONSTRAINT IF EXISTS makeup_requests_step1_status_check;
      ALTER TABLE makeup_requests ADD CONSTRAINT makeup_requests_step1_status_check
        CHECK (step1_status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE makeup_requests DROP CONSTRAINT IF EXISTS makeup_requests_step2_status_check;
      ALTER TABLE makeup_requests ADD CONSTRAINT makeup_requests_step2_status_check
        CHECK (step2_status IN ('pending', 'approved', 'rejected'));
    `);
  }
}
