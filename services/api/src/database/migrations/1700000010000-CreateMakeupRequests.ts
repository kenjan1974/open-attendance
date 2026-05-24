import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMakeupRequests1700000010000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE makeup_requests (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id       UUID        NOT NULL REFERENCES employees(id),
        date              DATE        NOT NULL,
        makeup_time       TIME        NOT NULL,
        type              VARCHAR(15) NOT NULL CHECK (type IN ('clock_in','clock_out')),
        reason            TEXT,
        overall_status    VARCHAR(20) NOT NULL DEFAULT 'pending'
                            CHECK (overall_status IN ('pending','approved','rejected')),
        step1_approver_id UUID        REFERENCES employees(id),
        step1_status      VARCHAR(20) CHECK (step1_status IN ('pending','approved','rejected')),
        step1_at          TIMESTAMPTZ,
        step1_note        TEXT,
        step2_approver_id UUID        REFERENCES employees(id),
        step2_status      VARCHAR(20) CHECK (step2_status IN ('pending','approved','rejected')),
        step2_at          TIMESTAMPTZ,
        step2_note        TEXT,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_makeup_requests_employee ON makeup_requests(employee_id);
      CREATE INDEX idx_makeup_requests_status   ON makeup_requests(overall_status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS makeup_requests;`);
  }
}
