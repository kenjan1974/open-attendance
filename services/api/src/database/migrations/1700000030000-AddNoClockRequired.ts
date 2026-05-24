import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNoClockRequired1700000030000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE employees
        ADD COLUMN no_clock_required BOOLEAN NOT NULL DEFAULT false;
      CREATE INDEX idx_employees_no_clock_required
        ON employees(no_clock_required) WHERE no_clock_required = true;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_employees_no_clock_required;
      ALTER TABLE employees DROP COLUMN IF EXISTS no_clock_required;
    `);
  }
}
