import { DataSource } from 'typeorm';

export async function seedShifts(dataSource: DataSource): Promise<void> {
  // 新規則：標準班 08:30-18:00，彈性窗口 08:00-09:35（09:36 開始算遲到）
  // flex_minutes 於新規則中不再直接決定遲到門檻，保留 66 作為說明用途（08:30 + 66min = 09:36）
  await dataSource.query(`
    INSERT INTO shifts (name, shift_type, start_time, end_time, flex_minutes, is_default)
    VALUES ('標準全天班（08:30-18:00）', 'fixed', '08:30:00', '18:00:00', 66, true)
    ON CONFLICT DO NOTHING;

    INSERT INTO shifts (name, shift_type, min_hours)
    VALUES ('彈性班（9.5h）', 'flexible', 9.5)
    ON CONFLICT DO NOTHING;
  `);
  console.log('Shifts seeded.');
}
