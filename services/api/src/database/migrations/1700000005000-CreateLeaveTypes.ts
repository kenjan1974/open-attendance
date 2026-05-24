import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveTypes1700000005000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE leave_types (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name                VARCHAR(50)  NOT NULL,
        max_days            NUMERIC(5,1),
        requires_attachment BOOLEAN      NOT NULL DEFAULT false,
        is_paid             BOOLEAN      NOT NULL DEFAULT true,
        is_active           BOOLEAN      NOT NULL DEFAULT true,
        approval_level      SMALLINT     NOT NULL DEFAULT 1
                              CHECK (approval_level IN (1, 2)),
        created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS leave_types;`);
  }
}
