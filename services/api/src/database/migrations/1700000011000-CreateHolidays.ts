import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateHolidays1700000011000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE holidays (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        date       DATE         NOT NULL,
        name       VARCHAR(100) NOT NULL,
        type       VARCHAR(30)  NOT NULL
                     CHECK (type IN ('national_holiday','company_holiday','makeup_workday')),
        year       SMALLINT     NOT NULL,
        created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        UNIQUE (date, type)
      );

      CREATE INDEX idx_holidays_year ON holidays(year);
      CREATE INDEX idx_holidays_date ON holidays(date);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS holidays;`);
  }
}
