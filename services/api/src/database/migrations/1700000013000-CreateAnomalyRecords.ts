import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAnomalyRecords1700000013000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE anomaly_records (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id      UUID        NOT NULL REFERENCES employees(id),
        date             DATE        NOT NULL,
        anomaly_type     VARCHAR(30) NOT NULL
                           CHECK (anomaly_type IN (
                             'late','early_leave','missing_clock_in',
                             'missing_clock_out','absent','gps_anomaly','insufficient_hours'
                           )),
        severity         VARCHAR(10) NOT NULL CHECK (severity IN ('warning','critical')),
        description      TEXT,
        detected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending','explained','approved','dismissed')),
        resolved_by      UUID        REFERENCES employees(id),
        resolved_at      TIMESTAMPTZ,
        resolution_type  VARCHAR(20)
                           CHECK (resolution_type IN ('makeup','leave','confirmed','waived')),
        resolution_note  TEXT,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_anomaly_employee_date ON anomaly_records(employee_id, date);
      CREATE INDEX idx_anomaly_status        ON anomaly_records(status);
      CREATE INDEX idx_anomaly_type          ON anomaly_records(anomaly_type);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS anomaly_records;`);
  }
}
