import { Pool, types, type PoolClient, type QueryResultRow } from "pg";

// Return timestamps as ISO strings (not Date objects) so rows serialize the same everywhere.
types.setTypeParser(1184, (v) => new Date(v).toISOString()); // timestamptz
types.setTypeParser(1114, (v) => new Date(v + "Z").toISOString()); // timestamp
types.setTypeParser(20, (v) => Number(v)); // int8 (counts, bigserial)

// One pool per server process. Kept on globalThis so dev hot-reloads don't leak pools.
const g = globalThis as unknown as { __keyringPool?: Pool };

export function pool(): Pool {
  if (!g.__keyringPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    g.__keyringPool = new Pool({ connectionString, max: 10 });
    g.__keyringPool.on("error", (err) => console.error("[db] idle client error", err));
  }
  return g.__keyringPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const res = await pool().query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
