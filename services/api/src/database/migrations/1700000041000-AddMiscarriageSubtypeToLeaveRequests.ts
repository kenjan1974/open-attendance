import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMiscarriageSubtypeToLeaveRequests1700000041000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE leave_requests
        ADD COLUMN miscarriage_subtype VARCHAR(30)
        CHECK (miscarriage_subtype IN ('over_3_months', 'between_2_and_3_months', 'under_2_months'));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE leave_requests DROP COLUMN IF EXISTS miscarriage_subtype;
    `);
  }
}
