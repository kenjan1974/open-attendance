import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLineBindingCodes1700000016000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE line_binding_codes (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID        NOT NULL REFERENCES employees(id),
        code        VARCHAR(20) NOT NULL UNIQUE,
        expires_at  TIMESTAMPTZ NOT NULL,
        used_at     TIMESTAMPTZ,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_binding_codes_employee ON line_binding_codes(employee_id);
      CREATE INDEX idx_binding_codes_code     ON line_binding_codes(code);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS line_binding_codes;`);
  }
}
