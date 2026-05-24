import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificationLog1700000019000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE notification_log (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id      UUID        NOT NULL REFERENCES employees(id),
        channel          VARCHAR(10) NOT NULL CHECK (channel IN ('line','fcm')),
        message_type     VARCHAR(50) NOT NULL,
        content_summary  VARCHAR(500),
        sent_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        delivery_status  VARCHAR(10) NOT NULL DEFAULT 'sent'
                           CHECK (delivery_status IN ('sent','delivered','failed')),
        retry_count      SMALLINT    NOT NULL DEFAULT 0,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_notification_log_employee ON notification_log(employee_id);
      CREATE INDEX idx_notification_log_sent     ON notification_log(sent_at);
      CREATE INDEX idx_notification_log_status   ON notification_log(delivery_status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS notification_log;`);
  }
}
