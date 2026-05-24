import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCronLocks1700000038000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE cron_locks (
        job_name  VARCHAR(100) PRIMARY KEY,
        locked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS cron_locks`);
  }
}
