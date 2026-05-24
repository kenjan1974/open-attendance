import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';

dotenv.config({ path: `.env.${process.env.NODE_ENV || 'development'}` });

const databaseUrl = process.env.DATABASE_URL;

export const AppDataSource = new DataSource(
  databaseUrl
    ? {
        type: 'postgres',
        url: databaseUrl,
        ssl: { rejectUnauthorized: false },
        entities: ['src/**/*.entity.ts'],
        migrations: ['src/database/migrations/!(*spec).ts'],
        synchronize: false,
        logging: process.env.NODE_ENV === 'development',
        extra: { family: 4 },
      }
    : {
        type: 'postgres',
        host: process.env.DB_HOST,
        port: parseInt(process.env.DB_PORT || '5432'),
        username: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
        entities: ['src/**/*.entity.ts'],
        migrations: ['src/database/migrations/!(*spec).ts'],
        synchronize: false,
        logging: process.env.NODE_ENV === 'development',
        extra: { family: 4 },
      },
);
