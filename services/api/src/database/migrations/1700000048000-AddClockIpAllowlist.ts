import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClockIpAllowlist1700000048000 implements MigrationInterface {
  name = 'AddClockIpAllowlist1700000048000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE company_settings
      ADD COLUMN IF NOT EXISTS clock_ip_allowlist TEXT
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE company_settings
      DROP COLUMN IF EXISTS clock_ip_allowlist
    `);
  }
}
