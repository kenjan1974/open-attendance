import { DataSource } from 'typeorm';

export async function seedLeaveSeniorityRules(dataSource: DataSource): Promise<void> {
  // 勞基法第 38 條規定
  await dataSource.query(`
    INSERT INTO leave_seniority_rules
      (seniority_months_from, seniority_months_to, days_entitled)
    VALUES
      (6,   12,   3),
      (12,  24,   7),
      (24,  36,   10),
      (36,  60,   14),
      (60,  120,  15),
      (120, NULL, 30)
    ON CONFLICT DO NOTHING;
  `);
  console.log('Leave seniority rules seeded.');
}
