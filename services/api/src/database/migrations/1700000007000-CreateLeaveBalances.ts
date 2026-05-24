import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveBalances1700000007000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE leave_balances (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id    UUID         NOT NULL REFERENCES employees(id),
        leave_type_id  UUID         NOT NULL REFERENCES leave_types(id),
        year           SMALLINT     NOT NULL,
        total_days     NUMERIC(5,1) NOT NULL DEFAULT 0,
        used_days      NUMERIC(5,1) NOT NULL DEFAULT 0,
        remaining_days NUMERIC(5,1) GENERATED ALWAYS AS (total_days - used_days) STORED,
        created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        UNIQUE (employee_id, leave_type_id, year)
      );

      CREATE INDEX idx_leave_balances_employee_year ON leave_balances(employee_id, year);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS leave_balances;`);
  }
}
