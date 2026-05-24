import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';

export async function seedAdminUser(dataSource: DataSource): Promise<void> {
  const passwordHash = await bcrypt.hash('Admin@1234', 12);

  await dataSource.query(
    `INSERT INTO employees
       (emp_no, name, email, hire_date, role, status, password_hash)
     VALUES
       ('ADMIN001', '系統管理員', 'admin@company.com', NOW(), 1, 'active', $1)
     ON CONFLICT (emp_no) DO NOTHING;`,
    [passwordHash],
  );

  console.log('Admin user seeded (emp_no: ADMIN001, password: Admin@1234).');
  console.log('IMPORTANT: Change the admin password after first login!');
}
