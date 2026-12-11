import { Pool, QueryResult, QueryResultRow } from "pg";
import { env } from "./env";

export { Pool };

declare global {
  // Preserve singleton pool across Next.js hot reloads
  var __ursPgPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!globalThis.__ursPgPool) {
    globalThis.__ursPgPool = new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalThis.__ursPgPool;
}

/**
 * Execute a parameterized SQL query ($1, $2, ...) using the least-privilege `urs_app` DB account.
 * Never concatenate untrusted input into `text`.
 */
export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: readonly unknown[] = []
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params as unknown[]);
}

export async function closePool(): Promise<void> {
  if (globalThis.__ursPgPool) {
    await globalThis.__ursPgPool.end();
    globalThis.__ursPgPool = undefined;
  }
}
