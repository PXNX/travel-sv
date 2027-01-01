import { SQL } from 'bun';
import { drizzle } from 'drizzle-orm/bun-sql';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL || 'postgresql://localhost:5432/trainstation';
const client = new SQL(connectionString);
export const db = drizzle(client, { schema });
