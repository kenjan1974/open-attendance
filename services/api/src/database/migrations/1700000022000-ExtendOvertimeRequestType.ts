import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendOvertimeRequestType1700000022000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- 移除舊 check constraint，加入 typhoon 類型
      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_overtime_type_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_overtime_type_check
        CHECK (overtime_type IN ('weekday', 'weekend', 'holiday', 'typhoon'));

      -- 擴大 hours 精度
      ALTER TABLE overtime_requests ALTER COLUMN hours TYPE NUMERIC(5,2);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE overtime_requests DROP CONSTRAINT IF EXISTS overtime_requests_overtime_type_check;
      ALTER TABLE overtime_requests ADD CONSTRAINT overtime_requests_overtime_type_check
        CHECK (overtime_type IN ('weekday', 'weekend', 'holiday'));
      ALTER TABLE overtime_requests ALTER COLUMN hours TYPE NUMERIC(4,2);
    `);
  }
}
