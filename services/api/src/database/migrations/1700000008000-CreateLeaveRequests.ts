import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveRequests1700000008000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE leave_requests (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id       UUID         NOT NULL REFERENCES employees(id),
        leave_type_id     UUID         NOT NULL REFERENCES leave_types(id),
        start_date        DATE         NOT NULL,
        end_date          DATE         NOT NULL,
        hours             NUMERIC(5,1) NOT NULL,
        reason            TEXT,
        attachment_url    VARCHAR(500),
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

      CREATE INDEX idx_leave_requests_employee        ON leave_requests(employee_id);
      CREATE INDEX idx_leave_requests_status          ON leave_requests(overall_status);
      CREATE INDEX idx_leave_requests_step1_approver  ON leave_requests(step1_approver_id);
      CREATE INDEX idx_leave_requests_step2_approver  ON leave_requests(step2_approver_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS leave_requests;`);
  }
}
