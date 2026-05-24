import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixAnomalyRecordsConstraints1700000029000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // anomaly_type CHECK：補上 wifi_anomaly（程式碼已使用但未加入允許清單）
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_anomaly_type_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_anomaly_type_check
        CHECK (anomaly_type IN (
          'late', 'early_leave', 'missing_clock_in',
          'missing_clock_out', 'absent', 'gps_anomaly',
          'insufficient_hours', 'wifi_anomaly'
        ));
    `);

    // status CHECK：補上 resolved（AnomalyService.resolve() 實際寫入的值）
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_status_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_status_check
        CHECK (status IN ('pending', 'explained', 'approved', 'dismissed', 'resolved'));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_anomaly_type_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_anomaly_type_check
        CHECK (anomaly_type IN (
          'late', 'early_leave', 'missing_clock_in',
          'missing_clock_out', 'absent', 'gps_anomaly', 'insufficient_hours'
        ));
    `);

    await queryRunner.query(`
      ALTER TABLE anomaly_records
        DROP CONSTRAINT IF EXISTS anomaly_records_status_check;
    `);
    await queryRunner.query(`
      ALTER TABLE anomaly_records
        ADD CONSTRAINT anomaly_records_status_check
        CHECK (status IN ('pending', 'explained', 'approved', 'dismissed'));
    `);
  }
}
