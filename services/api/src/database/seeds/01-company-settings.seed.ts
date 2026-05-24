import { DataSource } from 'typeorm';

export async function seedCompanySettings(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    INSERT INTO company_settings (company_name, geo_fence_radius)
    VALUES ('我的公司', 100)
    ON CONFLICT DO NOTHING;
  `);
  console.log('Company settings seeded.');
}
