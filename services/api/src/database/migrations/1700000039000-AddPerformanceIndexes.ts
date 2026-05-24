import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPerformanceIndexes1700000039000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_leave_requests_status_dates
        ON leave_requests(overall_status, start_date, end_date);

      CREATE INDEX IF NOT EXISTS idx_attendance_employee_status_date
        ON attendance(employee_id, status, date);

      CREATE INDEX IF NOT EXISTS idx_overtime_requests_status_date_employee
        ON overtime_requests(overall_status, date, employee_id);

      CREATE INDEX IF NOT EXISTS idx_leave_requests_step1_status
        ON leave_requests(step1_approver_id, overall_status);
      CREATE INDEX IF NOT EXISTS idx_leave_requests_step2_status
        ON leave_requests(step2_approver_id, overall_status);
      CREATE INDEX IF NOT EXISTS idx_overtime_requests_step1_status
        ON overtime_requests(step1_approver_id, overall_status);
      CREATE INDEX IF NOT EXISTS idx_overtime_requests_step2_status
        ON overtime_requests(step2_approver_id, overall_status);
      CREATE INDEX IF NOT EXISTS idx_makeup_requests_step1_status
        ON makeup_requests(step1_approver_id, overall_status);
      CREATE INDEX IF NOT EXISTS idx_makeup_requests_step2_status
        ON makeup_requests(step2_approver_id, overall_status);

      CREATE INDEX IF NOT EXISTS idx_employee_devices_employee_active
        ON employee_devices(employee_id, is_active);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_employee_devices_employee_active;
      DROP INDEX IF EXISTS idx_makeup_requests_step2_status;
      DROP INDEX IF EXISTS idx_makeup_requests_step1_status;
      DROP INDEX IF EXISTS idx_overtime_requests_step2_status;
      DROP INDEX IF EXISTS idx_overtime_requests_step1_status;
      DROP INDEX IF EXISTS idx_leave_requests_step2_status;
      DROP INDEX IF EXISTS idx_leave_requests_step1_status;
      DROP INDEX IF EXISTS idx_overtime_requests_status_date_employee;
      DROP INDEX IF EXISTS idx_attendance_employee_status_date;
      DROP INDEX IF EXISTS idx_leave_requests_status_dates;
    `);
  }
}
