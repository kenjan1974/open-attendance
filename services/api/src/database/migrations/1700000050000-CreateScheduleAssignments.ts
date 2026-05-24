import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateScheduleAssignments1700000050000 implements MigrationInterface {
  name = 'CreateScheduleAssignments1700000050000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS schedule_assignments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        shift_id UUID NOT NULL REFERENCES shifts(id) ON DELETE RESTRICT,
        note VARCHAR(200),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_schedule_assignments_employee_date UNIQUE (employee_id, date)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_schedule_assignments_date
      ON schedule_assignments (date)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS idx_schedule_assignments_date');
    await queryRunner.query('DROP TABLE IF EXISTS schedule_assignments');
  }
}
