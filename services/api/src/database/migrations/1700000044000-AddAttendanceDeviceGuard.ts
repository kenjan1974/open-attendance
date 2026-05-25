import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAttendanceDeviceGuard1700000044000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE attendance
        ADD COLUMN IF NOT EXISTS clock_in_device_hash VARCHAR(64),
        ADD COLUMN IF NOT EXISTS clock_in_device_platform VARCHAR(10),
        ADD COLUMN IF NOT EXISTS clock_in_device_model VARCHAR(120),
        ADD COLUMN IF NOT EXISTS clock_out_device_hash VARCHAR(64),
        ADD COLUMN IF NOT EXISTS clock_out_device_platform VARCHAR(10),
        ADD COLUMN IF NOT EXISTS clock_out_device_model VARCHAR(120);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_attendance_clock_in_device_day
        ON attendance(clock_in_device_hash, date)
        WHERE clock_in_device_hash IS NOT NULL AND clock_in IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_attendance_clock_out_device_day
        ON attendance(clock_out_device_hash, date)
        WHERE clock_out_device_hash IS NOT NULL AND clock_out IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_attendance_clock_out_device_day;`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_attendance_clock_in_device_day;`);
    await queryRunner.query(`
      ALTER TABLE attendance
        DROP COLUMN IF EXISTS clock_out_device_model,
        DROP COLUMN IF EXISTS clock_out_device_platform,
        DROP COLUMN IF EXISTS clock_out_device_hash,
        DROP COLUMN IF EXISTS clock_in_device_model,
        DROP COLUMN IF EXISTS clock_in_device_platform,
        DROP COLUMN IF EXISTS clock_in_device_hash;
    `);
  }
}
