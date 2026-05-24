import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuditLog1700000014000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE audit_log (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        operator_id      UUID        REFERENCES employees(id),
        action           VARCHAR(50) NOT NULL,
        target_table     VARCHAR(50) NOT NULL,
        target_id        UUID,
        old_value_json   JSONB,
        new_value_json   JSONB,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_audit_log_operator ON audit_log(operator_id);
      CREATE INDEX idx_audit_log_target   ON audit_log(target_table, target_id);
      CREATE INDEX idx_audit_log_created  ON audit_log(created_at);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS audit_log;`);
  }
}
