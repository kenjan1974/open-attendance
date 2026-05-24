import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLeaveRequestTimeFields1700000024000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE leave_requests ADD COLUMN start_time TIME;
      ALTER TABLE leave_requests ADD COLUMN end_time TIME;
      ALTER TABLE leave_requests ADD COLUMN unit VARCHAR(10) NOT NULL DEFAULT 'day'
        CHECK (unit IN ('hour', 'half_day', 'day'));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE leave_requests DROP COLUMN IF EXISTS unit;
      ALTER TABLE leave_requests DROP COLUMN IF EXISTS end_time;
      ALTER TABLE leave_requests DROP COLUMN IF EXISTS start_time;
    `);
  }
}
