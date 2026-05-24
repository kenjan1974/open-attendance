import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateShifts1700000002000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE shifts (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name         VARCHAR(100)  NOT NULL,
        shift_type   VARCHAR(10)   NOT NULL CHECK (shift_type IN ('fixed', 'flexible')),
        start_time   TIME,
        end_time     TIME,
        flex_minutes INTEGER,
        min_hours    NUMERIC(4,2),
        is_default   BOOLEAN       NOT NULL DEFAULT false,
        created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS shifts;`);
  }
}
