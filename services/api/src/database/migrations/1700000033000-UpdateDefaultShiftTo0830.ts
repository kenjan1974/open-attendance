import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 依 2026-04 Demo 結論：標準班由 09:30-19:00 改為 08:30-18:00
 * 只更新 is_default = true 且名稱相符的預設班別；自訂班別保留原值。
 */
export class UpdateDefaultShiftTo08301700000033000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE shifts
         SET name = '標準全天班（08:30-18:00）',
             start_time = '08:30:00',
             end_time = '18:00:00',
             flex_minutes = 66
       WHERE is_default = true
         AND shift_type = 'fixed'
         AND start_time = '09:30:00'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE shifts
         SET name = '標準全天班（09:30-19:00）',
             start_time = '09:30:00',
             end_time = '19:00:00',
             flex_minutes = 5
       WHERE is_default = true
         AND shift_type = 'fixed'
         AND start_time = '08:30:00'
    `);
  }
}
