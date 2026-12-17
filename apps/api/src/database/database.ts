import { drizzle } from 'drizzle-orm/node-postgres';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const connection_string = process.env.DATABASE_URL ?? '';
// Query parameters can include patient information; never log SQL parameters.
const logger = false;
/** Shared request pool. Long-lived realtime listeners use a separate checked-out client. */
export const pgPool = new Pool({ connectionString: connection_string });
export const dbConnection = drizzle({
    client: pgPool,
    logger,
});
