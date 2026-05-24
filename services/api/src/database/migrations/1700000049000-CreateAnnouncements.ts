import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAnnouncements1700000049000 implements MigrationInterface {
  name = 'CreateAnnouncements1700000049000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        title VARCHAR(160) NOT NULL,
        content TEXT NOT NULL,
        category VARCHAR(40) NOT NULL DEFAULT 'general',
        is_published BOOLEAN NOT NULL DEFAULT false,
        published_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_announcements_published
      ON announcements (is_published, published_at, expires_at)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS idx_announcements_published');
    await queryRunner.query('DROP TABLE IF EXISTS announcements');
  }
}
