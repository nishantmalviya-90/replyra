import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { config, serverDir } from './config.ts';

type Row = Record<string, any>;

/** The one method every query goes through, inside or outside a transaction. */
export interface Queryable {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

interface Database extends Queryable {
  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>;
}

let database: Database;

/** Real Postgres, used when DATABASE_URL is set. */
function connectPostgres(url: string): Database {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  // Hosted databases close idle connections. Without this handler that would crash the server.
  pool.on('error', (err) => console.error('Idle database connection closed:', err.message));

  return {
    query: (sql, params) => pool.query(sql, params) as any,
    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await work(client as any);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

/** PGlite: Postgres running inside Node, so local setup needs no database install. */
async function connectLocal(dataDir?: string): Promise<Database> {
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = new PGlite(dataDir);
  await lite.waitReady;
  return {
    query: (sql, params) => lite.query(sql, params) as any,
    transaction: (work) => lite.transaction((tx) => work(tx as any)) as any,
  };
}

export async function initDb(options: { inMemory?: boolean } = {}) {
  if (options.inMemory) {
    database = await connectLocal();
  } else if (config.databaseUrl) {
    database = connectPostgres(config.databaseUrl);
  } else {
    database = await connectLocal(path.join(serverDir, '.data'));
  }

  const schema = fs.readFileSync(path.join(serverDir, 'db', 'schema.sql'), 'utf8');
  const statements = schema
    .replace(/^\s*--.*$/gm, '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of statements) await database.query(statement);
}

export const db: Database = {
  query: (sql, params) => database.query(sql, params),
  transaction: (work) => database.transaction(work),
};
