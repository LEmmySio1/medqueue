import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL ?? '' });

async function truncateDatabase(): Promise<void> {
    try {
        await pool.query(`
            drop schema if exists drizzle cascade;
            drop schema "public" cascade;
            create schema public;
        `);
        console.log('Database schemas cleared. Run db:migrate before starting the API.');
    } catch {
        console.error('Database truncation failed. Check the local database configuration and permissions.');
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

void truncateDatabase();
