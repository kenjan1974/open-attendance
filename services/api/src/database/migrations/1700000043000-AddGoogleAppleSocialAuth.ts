import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGoogleAppleSocialAuth1700000043000 implements MigrationInterface {
  name = 'AddGoogleAppleSocialAuth1700000043000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "employees"
        ADD COLUMN "google_id"          VARCHAR(255) UNIQUE,
        ADD COLUMN "google_email"        VARCHAR(255),
        ADD COLUMN "google_binding_at"   TIMESTAMPTZ,
        ADD COLUMN "apple_id"            VARCHAR(255) UNIQUE,
        ADD COLUMN "apple_email"         VARCHAR(255),
        ADD COLUMN "apple_binding_at"    TIMESTAMPTZ
    `);
    await queryRunner.query(`CREATE INDEX "IDX_employees_google_id" ON "employees" ("google_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_employees_apple_id" ON "employees" ("apple_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_employees_apple_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_employees_google_id"`);
    await queryRunner.query(`
      ALTER TABLE "employees"
        DROP COLUMN IF EXISTS "apple_binding_at",
        DROP COLUMN IF EXISTS "apple_email",
        DROP COLUMN IF EXISTS "apple_id",
        DROP COLUMN IF EXISTS "google_binding_at",
        DROP COLUMN IF EXISTS "google_email",
        DROP COLUMN IF EXISTS "google_id"
    `);
  }
}
