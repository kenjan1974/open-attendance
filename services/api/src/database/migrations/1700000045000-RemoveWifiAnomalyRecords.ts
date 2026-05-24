import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveWifiAnomalyRecords1700000045000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM anomaly_records
      WHERE anomaly_type = 'wifi_anomaly';
    `);
  }

  public async down(): Promise<void> {
    // Wi-Fi 異常已不再符合現行規則；刪除後不嘗試還原誤判資料。
  }
}
