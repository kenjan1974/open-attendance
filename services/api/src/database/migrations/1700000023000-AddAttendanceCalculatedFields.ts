import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAttendanceCalculatedFields1700000023000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE attendance ADD COLUMN expected_clock_out TIMESTAMPTZ;
      ALTER TABLE attendance ADD COLUMN late_minutes INT DEFAULT 0;
      ALTER TABLE attendance ADD COLUMN early_leave_minutes INT DEFAULT 0;
      ALTER TABLE attendance ADD COLUMN overtime_hours NUMERIC(5,2) DEFAULT 0;
      ALTER TABLE attendance ADD COLUMN meal_allowance INT DEFAULT 0;
      ALTER TABLE attendance ADD COLUMN is_overnight BOOLEAN NOT NULL DEFAULT false;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE attendance DROP COLUMN IF EXISTS is_overnight;
      ALTER TABLE attendance DROP COLUMN IF EXISTS meal_allowance;
      ALTER TABLE attendance DROP COLUMN IF EXISTS overtime_hours;
      ALTER TABLE attendance DROP COLUMN IF EXISTS early_leave_minutes;
      ALTER TABLE attendance DROP COLUMN IF EXISTS late_minutes;
      ALTER TABLE attendance DROP COLUMN IF EXISTS expected_clock_out;
    `);
  }
}
