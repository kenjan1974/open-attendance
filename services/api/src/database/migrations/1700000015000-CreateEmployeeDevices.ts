import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmployeeDevices1700000015000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE employee_devices (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id   UUID         NOT NULL REFERENCES employees(id),
        device_token  VARCHAR(500) NOT NULL,
        device_name   VARCHAR(100),
        platform      VARCHAR(10)  NOT NULL CHECK (platform IN ('ios','android')),
        is_active     BOOLEAN      NOT NULL DEFAULT true,
        registered_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_employee_devices_employee ON employee_devices(employee_id);
      CREATE INDEX idx_employee_devices_active   ON employee_devices(is_active);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS employee_devices;`);
  }
}
