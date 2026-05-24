import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLineBindingCodeAttemptLock1700000035000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE line_binding_codes
        ADD COLUMN failed_attempts INT NOT NULL DEFAULT 0,
        ADD COLUMN locked_until TIMESTAMPTZ;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE line_binding_codes
        DROP COLUMN IF EXISTS locked_until,
        DROP COLUMN IF EXISTS failed_attempts;
    `);
  }
}
