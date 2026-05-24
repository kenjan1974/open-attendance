import { MigrationInterface, QueryRunner } from 'typeorm';

export class RequireAnnualLeaveApproval1700000042000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE leave_types
      SET needs_approval = true
      WHERE code = 'annual_leave';
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE leave_types
      SET needs_approval = false
      WHERE code = 'annual_leave';
    `);
  }
}
