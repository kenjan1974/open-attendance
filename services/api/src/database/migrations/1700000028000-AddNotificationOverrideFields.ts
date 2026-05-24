import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificationOverrideFields1700000028000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE notification_log
        ADD COLUMN IF NOT EXISTS is_override BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS override_target VARCHAR(100);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE notification_log
        DROP COLUMN IF EXISTS override_target,
        DROP COLUMN IF EXISTS is_override;
    `);
  }
}
