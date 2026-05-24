import { DataSource } from 'typeorm';

export async function seedHolidays(dataSource: DataSource): Promise<void> {
  const year = new Date().getFullYear();

  // 2026 年台灣國定假日（依行政院人事行政總處公告）
  const holidays = [
    { date: `${year}-01-01`, name: '中華民國開國紀念日' },
    { date: `${year}-01-27`, name: '春節' },
    { date: `${year}-01-28`, name: '春節' },
    { date: `${year}-01-29`, name: '春節' },
    { date: `${year}-01-30`, name: '春節' },
    { date: `${year}-02-28`, name: '和平紀念日' },
    { date: `${year}-04-03`, name: '兒童節' },
    { date: `${year}-04-04`, name: '清明節' },
    { date: `${year}-05-01`, name: '勞動節' },
    { date: `${year}-06-19`, name: '端午節' },
    { date: `${year}-09-26`, name: '中秋節' },
    { date: `${year}-10-10`, name: '國慶日' },
  ];

  for (const h of holidays) {
    await dataSource.query(
      `INSERT INTO holidays (date, name, type, year)
       VALUES ($1, $2, 'national_holiday', $3)
       ON CONFLICT (date, type) DO NOTHING;`,
      [h.date, h.name, year],
    );
  }
  console.log(`Holidays seeded for ${year}.`);
}
