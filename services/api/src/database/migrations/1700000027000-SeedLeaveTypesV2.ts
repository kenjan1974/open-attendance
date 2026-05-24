import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedLeaveTypesV21700000027000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 先更新既有 seed 資料的 code 欄位（保留 FK 關聯）
    await queryRunner.query(`
      UPDATE leave_types SET code = 'annual_leave',       min_unit = 'half_day', min_unit_value = 0.5, pay_type = 'full',   is_backend_granted = false, is_continuous = false, needs_approval = false, sort_order = 1  WHERE name = '特休' AND code IS NULL;
      UPDATE leave_types SET code = 'personal_leave',     min_unit = 'hour',     min_unit_value = 1,   pay_type = 'unpaid', is_backend_granted = false, is_continuous = false, needs_approval = true,  sort_order = 2  WHERE name = '事假' AND code IS NULL;
      UPDATE leave_types SET code = 'sick_leave',         min_unit = 'hour',     min_unit_value = 1,   pay_type = 'half',   is_backend_granted = false, is_continuous = false, needs_approval = true,  sort_order = 3  WHERE name = '病假' AND code IS NULL;
      UPDATE leave_types SET code = 'marriage_leave',     min_unit = 'day',      min_unit_value = 1,   pay_type = 'full',   is_backend_granted = true,  is_continuous = false, needs_approval = true,  sort_order = 6  WHERE name = '婚假' AND code IS NULL;
      UPDATE leave_types SET code = 'bereavement_leave',  min_unit = 'day',      min_unit_value = 1,   pay_type = 'full',   is_backend_granted = true,  is_continuous = false, needs_approval = true,  max_days = NULL, sort_order = 7 WHERE name = '喪假' AND code IS NULL;
      UPDATE leave_types SET code = 'official_leave',     min_unit = 'hour',     min_unit_value = 1,   pay_type = 'full',   is_backend_granted = false, is_continuous = false, needs_approval = true,  sort_order = 13 WHERE name = '公假' AND code IS NULL;
    `);

    // 插入新增的假別（不存在的才插入）
    await queryRunner.query(`
      INSERT INTO leave_types (code, name, max_days, min_unit, min_unit_value, pay_type, is_backend_granted, is_continuous, needs_approval, requires_attachment, is_paid, is_active, approval_level, sort_order)
      VALUES
        ('menstrual_leave',    '生理假',         NULL, 'half_day', 0.5, 'half',   false, false, true,  false, true,  true, 1, 4),
        ('family_care_leave',  '家庭照顧假',     7,    'hour',     1,   'unpaid', false, false, true,  false, false, true, 1, 5),
        ('work_injury_leave',  '公傷病假',       NULL, 'day',      1,   'full',   true,  false, true,  true,  true,  true, 2, 8),
        ('maternity_leave',    '產假',           56,   'day',      1,   'full',   true,  true,  true,  true,  true,  true, 2, 9),
        ('miscarriage_leave',  '流產假',         NULL, 'day',      1,   'full',   true,  true,  true,  true,  true,  true, 2, 10),
        ('prenatal_checkup',   '產檢假',         7,    'hour',     1,   'full',   true,  false, true,  true,  true,  true, 2, 11),
        ('paternity_leave',    '陪產檢及陪產假', 7,    'half_day', 0.5, 'full',   true,  false, true,  false, true,  true, 2, 12)
      ON CONFLICT (code) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM leave_types WHERE code IN (
        'annual_leave', 'personal_leave', 'sick_leave', 'menstrual_leave',
        'family_care_leave', 'marriage_leave', 'bereavement_leave', 'work_injury_leave',
        'maternity_leave', 'miscarriage_leave', 'prenatal_checkup', 'paternity_leave',
        'official_leave'
      );
    `);
  }
}
