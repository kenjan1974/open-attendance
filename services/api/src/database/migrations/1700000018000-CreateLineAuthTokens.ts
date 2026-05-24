import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLineAuthTokens1700000018000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE line_auth_tokens (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id      UUID         NOT NULL REFERENCES employees(id) UNIQUE,
        line_user_id     VARCHAR(100) NOT NULL UNIQUE,
        access_token     TEXT         NOT NULL,
        refresh_token    TEXT,
        token_expires_at TIMESTAMPTZ  NOT NULL,
        created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_line_auth_tokens_line_user ON line_auth_tokens(line_user_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS line_auth_tokens;`);
  }
}
