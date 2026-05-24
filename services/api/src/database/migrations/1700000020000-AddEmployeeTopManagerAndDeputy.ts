import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmployeeTopManagerAndDeputy1700000020000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE employees ADD COLUMN is_top_manager BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE employees ADD COLUMN deputy_id UUID REFERENCES employees(id);

      -- 全公司最多一位 top_manager
      CREATE UNIQUE INDEX idx_employees_top_manager ON employees (is_top_manager) WHERE is_top_manager = true;
      CREATE INDEX idx_employees_deputy ON employees(deputy_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_employees_deputy;
      DROP INDEX IF EXISTS idx_employees_top_manager;
      ALTER TABLE employees DROP COLUMN IF EXISTS deputy_id;
      ALTER TABLE employees DROP COLUMN IF EXISTS is_top_manager;
    `);
  }
}
