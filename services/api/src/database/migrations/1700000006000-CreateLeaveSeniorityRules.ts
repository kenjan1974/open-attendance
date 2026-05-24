import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveSeniorityRules1700000006000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE leave_seniority_rules (
        id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        seniority_months_from INTEGER      NOT NULL,
        seniority_months_to   INTEGER,
        days_entitled         NUMERIC(5,1) NOT NULL,
        created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_seniority_rules_range
        ON leave_seniority_rules(seniority_months_from, seniority_months_to);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS leave_seniority_rules;`);
  }
}
