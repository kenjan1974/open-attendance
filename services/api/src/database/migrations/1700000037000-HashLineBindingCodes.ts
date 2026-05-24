import { MigrationInterface, QueryRunner } from 'typeorm';

export class HashLineBindingCodes1700000037000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE line_binding_codes
        ADD COLUMN code_hash VARCHAR(64),
        ALTER COLUMN code DROP NOT NULL;
    `);
    await queryRunner.query(`
      ALTER TABLE line_binding_codes
        DROP CONSTRAINT IF EXISTS line_binding_codes_code_key;
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_binding_codes_code_hash
        ON line_binding_codes(code_hash)
        WHERE code_hash IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_binding_codes_code_hash;
    `);
    await queryRunner.query(`
      DELETE FROM line_binding_codes WHERE code IS NULL;
    `);
    await queryRunner.query(`
      ALTER TABLE line_binding_codes
        ALTER COLUMN code SET NOT NULL,
        DROP COLUMN IF EXISTS code_hash;
    `);
    await queryRunner.query(`
      ALTER TABLE line_binding_codes
        ADD CONSTRAINT line_binding_codes_code_key UNIQUE (code);
    `);
  }
}
