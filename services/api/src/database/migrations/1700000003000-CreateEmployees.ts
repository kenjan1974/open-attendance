import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmployees1700000003000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE employees (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        emp_no              VARCHAR(20)   NOT NULL UNIQUE,
        name                VARCHAR(50)   NOT NULL,
        email               VARCHAR(255)  UNIQUE,
        phone               VARCHAR(20),
        department_id       UUID          REFERENCES departments(id),
        position            VARCHAR(100),
        hire_date           DATE          NOT NULL,
        shift_id            UUID          REFERENCES shifts(id),
        role                SMALLINT      NOT NULL DEFAULT 2 CHECK (role IN (1, 2, 99)),
        status              VARCHAR(20)   NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active', 'inactive')),
        password_hash       VARCHAR(255),
        line_user_id        VARCHAR(100)  UNIQUE,
        line_display_name   VARCHAR(100),
        line_binding_at     TIMESTAMPTZ,
        created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_employees_department ON employees(department_id);
      CREATE INDEX idx_employees_shift      ON employees(shift_id);
      CREATE INDEX idx_employees_role       ON employees(role);
      CREATE INDEX idx_employees_status     ON employees(status);
      CREATE INDEX idx_employees_line_user  ON employees(line_user_id);

      ALTER TABLE departments
        ADD CONSTRAINT fk_departments_manager
        FOREIGN KEY (manager_id) REFERENCES employees(id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE departments DROP CONSTRAINT IF EXISTS fk_departments_manager;
      DROP TABLE IF EXISTS employees;
    `);
  }
}
