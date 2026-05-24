import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCompanySettings1700000012000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE company_settings (
        id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_name         VARCHAR(200) NOT NULL,
        address              VARCHAR(500),
        lat                  NUMERIC(10,7),
        lng                  NUMERIC(10,7),
        geo_fence_radius     INTEGER DEFAULT 100,
        wifi_ssid            VARCHAR(100),
        overtime_rules_json  JSONB,
        line_channel_id      VARCHAR(100),
        line_channel_secret  VARCHAR(200),
        created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS company_settings;`);
  }
}
