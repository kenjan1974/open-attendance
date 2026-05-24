import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMonthlySalary1700000032000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE employees ADD COLUMN IF NOT EXISTS monthly_salary NUMERIC(10, 2) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE employees DROP COLUMN IF EXISTS monthly_salary`);
  }
}
