import { SQL } from 'bun';
const sql = new SQL(process.env.DATABASE_URL!);
await sql`ALTER TABLE segments ADD COLUMN IF NOT EXISTS transit_summary text`;
console.log('Added transit_summary column');
await sql.end();
