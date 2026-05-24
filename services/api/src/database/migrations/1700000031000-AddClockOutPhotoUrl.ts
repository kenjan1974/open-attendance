import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClockOutPhotoUrl1700000031000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE attendance ADD COLUMN IF NOT EXISTS clock_out_photo_url VARCHAR(500) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE attendance DROP COLUMN IF EXISTS clock_out_photo_url`);
  }
}
