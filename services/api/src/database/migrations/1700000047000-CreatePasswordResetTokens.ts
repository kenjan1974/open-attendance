import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePasswordResetTokens1700000047000 implements MigrationInterface {
  name = 'CreatePasswordResetTokens1700000047000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "password_reset_tokens" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "employee_id" UUID NOT NULL REFERENCES "employees"("id"),
        "token_hash" VARCHAR(64) NOT NULL UNIQUE,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "used_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "requested_by_employee_id" UUID REFERENCES "employees"("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_password_reset_tokens_employee_id" ON "password_reset_tokens" ("employee_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_password_reset_tokens_token_hash" ON "password_reset_tokens" ("token_hash")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_password_reset_tokens_requested_by_employee_id" ON "password_reset_tokens" ("requested_by_employee_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "password_reset_tokens"`);
  }
}
