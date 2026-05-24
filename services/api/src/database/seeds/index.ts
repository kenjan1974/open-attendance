import { AppDataSource } from '../data-source';
import { seedAdminUser } from './06-admin-user.seed';
import { seedCompanySettings } from './01-company-settings.seed';
import { seedHolidays } from './05-holidays.seed';
import { seedLeaveSeniorityRules } from './04-leave-seniority-rules.seed';
import { seedLeaveTypes } from './03-leave-types.seed';
import { seedShifts } from './02-shifts.seed';

async function runSeeds(): Promise<void> {
  await AppDataSource.initialize();
  console.log('Database connected, running seeds...');

  await seedCompanySettings(AppDataSource);
  await seedShifts(AppDataSource);
  await seedLeaveTypes(AppDataSource);
  await seedLeaveSeniorityRules(AppDataSource);
  await seedHolidays(AppDataSource);
  await seedAdminUser(AppDataSource);

  console.log('All seeds completed.');
  await AppDataSource.destroy();
}

runSeeds().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
