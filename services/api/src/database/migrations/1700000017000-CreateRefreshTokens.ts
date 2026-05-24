import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRefreshTokens1700000017000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE refresh_tokens (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID         NOT NULL REFERENCES employees(id),
        token_hash  VARCHAR(255) NOT NULL UNIQUE,
        expires_at  TIMESTAMPTZ  NOT NULL,
        created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        revoked_at  TIMESTAMPTZ
      );

      CREATE INDEX idx_refresh_tokens_employee ON refresh_tokens(employee_id);
      CREATE INDEX idx_refresh_tokens_hash     ON refresh_tokens(token_hash);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS refresh_tokens;`);
  }
}
