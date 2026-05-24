import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOvertimeRequests1700000009000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE overtime_requests (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id       UUID         NOT NULL REFERENCES employees(id),
        date              DATE         NOT NULL,
        start_time        TIME         NOT NULL,
        end_time          TIME         NOT NULL,
        hours             NUMERIC(4,2) NOT NULL,
        reason            TEXT,
        overtime_type     VARCHAR(20)  NOT NULL
                            CHECK (overtime_type IN ('weekday','weekend','holiday')),
        overall_status    VARCHAR(20)  NOT NULL DEFAULT 'pending'
                            CHECK (overall_status IN ('pending','approved','rejected')),
        step1_approver_id UUID         REFERENCES employees(id),
        step1_status      VARCHAR(20)  CHECK (step1_status IN ('pending','approved','rejected')),
        step1_at          TIMESTAMPTZ,
        step1_note        TEXT,
        step2_approver_id UUID         REFERENCES employees(id),
        step2_status      VARCHAR(20)  CHECK (step2_status IN ('pending','approved','rejected')),
        step2_at          TIMESTAMPTZ,
        step2_note        TEXT,
        created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_overtime_requests_employee ON overtime_requests(employee_id);
      CREATE INDEX idx_overtime_requests_status   ON overtime_requests(overall_status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS overtime_requests;`);
  }
}
