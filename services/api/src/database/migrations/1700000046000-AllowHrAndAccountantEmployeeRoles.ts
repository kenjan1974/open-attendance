import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowHrAndAccountantEmployeeRoles1700000046000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE employees
        DROP CONSTRAINT IF EXISTS employees_role_check;
    `);
    await queryRunner.query(`
      ALTER TABLE employees
        ADD CONSTRAINT employees_role_check
        CHECK (role IN (1, 2, 3, 4, 99));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE employees
        DROP CONSTRAINT IF EXISTS employees_role_check;
    `);
    await queryRunner.query(`
      ALTER TABLE employees
        ADD CONSTRAINT employees_role_check
        CHECK (role IN (1, 2, 99));
    `);
  }
}
