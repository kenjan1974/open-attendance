import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAttendance1700000004000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE attendance (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id       UUID          NOT NULL REFERENCES employees(id),
        shift_id          UUID          REFERENCES shifts(id),
        date              DATE          NOT NULL,
        clock_in          TIMESTAMPTZ,
        clock_out         TIMESTAMPTZ,
        clock_in_lat      NUMERIC(10,7),
        clock_in_lng      NUMERIC(10,7),
        clock_in_method   VARCHAR(20)   CHECK (clock_in_method IN ('gps','wifi','manual','remote')),
        clock_in_device_hash VARCHAR(64),
        clock_in_device_platform VARCHAR(10),
        clock_in_device_model VARCHAR(120),
        clock_out_lat     NUMERIC(10,7),
        clock_out_lng     NUMERIC(10,7),
        clock_out_method  VARCHAR(20)   CHECK (clock_out_method IN ('gps','wifi','manual','remote')),
        clock_out_device_hash VARCHAR(64),
        clock_out_device_platform VARCHAR(10),
        clock_out_device_model VARCHAR(120),
        is_remote         BOOLEAN       NOT NULL DEFAULT false,
        photo_url         VARCHAR(500),
        status            VARCHAR(30)   NOT NULL DEFAULT 'normal'
                            CHECK (status IN ('normal','late','early_leave','absent','insufficient_hours')),
        remark            TEXT,
        created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        UNIQUE (employee_id, date)
      );

      CREATE INDEX idx_attendance_employee_date ON attendance(employee_id, date);
      CREATE INDEX idx_attendance_date          ON attendance(date);
      CREATE INDEX idx_attendance_status        ON attendance(status);
      CREATE INDEX idx_attendance_clock_in_device_day
        ON attendance(clock_in_device_hash, date)
        WHERE clock_in_device_hash IS NOT NULL AND clock_in IS NOT NULL;
      CREATE INDEX idx_attendance_clock_out_device_day
        ON attendance(clock_out_device_hash, date)
        WHERE clock_out_device_hash IS NOT NULL AND clock_out IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS attendance;`);
  }
}
