import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWifiSsidToAttendance1700000020000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE attendance ADD COLUMN IF NOT EXISTS clock_in_wifi_ssid VARCHAR(100);
    `);
    await queryRunner.query(`
      ALTER TABLE attendance ADD COLUMN IF NOT EXISTS clock_out_wifi_ssid VARCHAR(100);
    `);
    // anomaly_type 加入 'wifi_anomaly' 和 'overtime'
    await queryRunner.query(`
      ALTER TABLE anomaly_records DROP CONSTRAINT IF EXISTS anomaly_records_anomaly_type_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records ADD CONSTRAINT anomaly_records_anomaly_type_check
        CHECK (anomaly_type IN ('late','early_leave','missing_clock_in','missing_clock_out','absent','gps_anomaly','insufficient_hours','wifi_anomaly','overtime'));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE attendance DROP COLUMN IF EXISTS clock_out_wifi_ssid;`);
    await queryRunner.query(`ALTER TABLE attendance DROP COLUMN IF EXISTS clock_in_wifi_ssid;`);
    await queryRunner.query(`
      ALTER TABLE anomaly_records DROP CONSTRAINT IF EXISTS anomaly_records_anomaly_type_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records ADD CONSTRAINT anomaly_records_anomaly_type_check
        CHECK (anomaly_type IN ('late','early_leave','missing_clock_in','missing_clock_out','absent','gps_anomaly','insufficient_hours'));
    `);
  }
}
