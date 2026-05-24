import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendNotificationLogAndCompanySettings1700000026000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- notification_log: 加入 reference 欄位 + email 管道
      ALTER TABLE notification_log ADD COLUMN reference_type VARCHAR(30);
      ALTER TABLE notification_log ADD COLUMN reference_id UUID;
      CREATE INDEX idx_notification_log_reference ON notification_log(reference_type, reference_id);

      -- 擴充 channel 允許 email
      ALTER TABLE notification_log DROP CONSTRAINT IF EXISTS notification_log_channel_check;
      ALTER TABLE notification_log ADD CONSTRAINT notification_log_channel_check
        CHECK (channel IN ('line', 'fcm', 'email'));

      -- notification_log: 加入 is_read 欄位（供個人通知查詢）
      ALTER TABLE notification_log ADD COLUMN is_read BOOLEAN NOT NULL DEFAULT false;

      -- company_settings: 加入 hr_department_id
      ALTER TABLE company_settings ADD COLUMN hr_department_id UUID REFERENCES departments(id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE company_settings DROP COLUMN IF EXISTS hr_department_id;

      ALTER TABLE notification_log DROP COLUMN IF EXISTS is_read;

      ALTER TABLE notification_log DROP CONSTRAINT IF EXISTS notification_log_channel_check;
      ALTER TABLE notification_log ADD CONSTRAINT notification_log_channel_check
        CHECK (channel IN ('line', 'fcm'));

      DROP INDEX IF EXISTS idx_notification_log_reference;
      ALTER TABLE notification_log DROP COLUMN IF EXISTS reference_id;
      ALTER TABLE notification_log DROP COLUMN IF EXISTS reference_type;
    `);
  }
}
