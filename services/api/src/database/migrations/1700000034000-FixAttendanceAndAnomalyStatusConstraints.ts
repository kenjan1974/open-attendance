import { MigrationInterface, QueryRunner } from 'typeorm';
import { ANOMALY_STATUS_VALUES, ANOMALY_TYPE_VALUES } from '../../anomaly/anomaly.constants';
import { ATTENDANCE_STATUS_VALUES } from '../../attendance/attendance.constants';

const PREVIOUS_ATTENDANCE_STATUS_VALUES = [
  'normal',
  'late',
  'early_leave',
  'absent',
  'insufficient_hours',
] as const;

const PREVIOUS_ANOMALY_TYPE_VALUES = [
  'late',
  'early_leave',
  'missing_clock_in',
  'missing_clock_out',
  'absent',
  'gps_anomaly',
  'insufficient_hours',
  'wifi_anomaly',
] as const;

const PREVIOUS_ANOMALY_STATUS_VALUES = [
  'pending',
  'explained',
  'approved',
  'dismissed',
  'resolved',
] as const;

const toSqlList = (values: readonly string[]): string =>
  values.map((value) => `'${value.replaceAll("'", "''")}'`).join(', ');

export class FixAttendanceAndAnomalyStatusConstraints1700000034000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE attendance
        DROP CONSTRAINT IF EXISTS attendance_status_check;
    `);
    await queryRunner.query(`
      ALTER TABLE attendance
        ADD CONSTRAINT attendance_status_check
        CHECK (status IN (${toSqlList(ATTENDANCE_STATUS_VALUES)}));
    `);

    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_anomaly_type_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_anomaly_type_check
        CHECK (anomaly_type IN (${toSqlList(ANOMALY_TYPE_VALUES)}));
    `);

    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_status_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_status_check
        CHECK (status IN (${toSqlList(ANOMALY_STATUS_VALUES)}));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE attendance
        DROP CONSTRAINT IF EXISTS attendance_status_check;
    `);
    await queryRunner.query(`
      ALTER TABLE attendance
        ADD CONSTRAINT attendance_status_check
        CHECK (status IN (${toSqlList(PREVIOUS_ATTENDANCE_STATUS_VALUES)}));
    `);

    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_anomaly_type_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_anomaly_type_check
        CHECK (anomaly_type IN (${toSqlList(PREVIOUS_ANOMALY_TYPE_VALUES)}));
    `);

    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_status_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_status_check
        CHECK (status IN (${toSqlList(PREVIOUS_ANOMALY_STATUS_VALUES)}));
    `);
  }
}
