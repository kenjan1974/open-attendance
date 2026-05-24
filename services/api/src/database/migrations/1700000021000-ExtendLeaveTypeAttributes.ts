import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendLeaveTypeAttributes1700000021000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE leave_types ADD COLUMN code VARCHAR(30) UNIQUE;
      ALTER TABLE leave_types ADD COLUMN min_unit VARCHAR(10) NOT NULL DEFAULT 'day'
        CHECK (min_unit IN ('hour', 'half_day', 'day'));
      ALTER TABLE leave_types ADD COLUMN min_unit_value NUMERIC(3,1) NOT NULL DEFAULT 1;
      ALTER TABLE leave_types ADD COLUMN pay_type VARCHAR(10) NOT NULL DEFAULT 'full'
        CHECK (pay_type IN ('full', 'half', 'unpaid'));
      ALTER TABLE leave_types ADD COLUMN is_backend_granted BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE leave_types ADD COLUMN is_continuous BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE leave_types ADD COLUMN needs_approval BOOLEAN NOT NULL DEFAULT true;
      ALTER TABLE leave_types ADD COLUMN sort_order SMALLINT NOT NULL DEFAULT 0;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE leave_types DROP COLUMN IF EXISTS sort_order;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS needs_approval;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS is_continuous;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS is_backend_granted;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS pay_type;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS min_unit_value;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS min_unit;
      ALTER TABLE leave_types DROP COLUMN IF EXISTS code;
    `);
  }
}
