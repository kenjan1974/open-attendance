import { DataSource } from 'typeorm';

export async function seedLeaveTypes(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    INSERT INTO leave_types (name, max_days, requires_attachment, is_paid, approval_level)
    VALUES
      ('特休',  NULL, false, true,  1),
      ('事假',  14,   false, false, 1),
      ('病假',  30,   false, true,  1),
      ('婚假',  8,    false, true,  2),
      ('喪假',  8,    false, true,  2),
      ('公假',  NULL, false, true,  2)
    ON CONFLICT DO NOTHING;
  `);
  console.log('Leave types seeded.');
}
