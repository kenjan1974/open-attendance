import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLineLoginCodes1700000036000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE line_login_codes (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID        NOT NULL REFERENCES employees(id),
        code_hash   VARCHAR(64) NOT NULL UNIQUE,
        expires_at  TIMESTAMPTZ NOT NULL,
        used_at     TIMESTAMPTZ,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_line_login_codes_employee ON line_login_codes(employee_id);
      CREATE INDEX idx_line_login_codes_hash     ON line_login_codes(code_hash);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS line_login_codes;`);
  }
}
