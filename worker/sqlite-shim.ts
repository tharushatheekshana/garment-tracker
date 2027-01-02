// Cloudflare Workers replacement for `node:sqlite` (aliased in wrangler.jsonc).
// It exposes the small DatabaseSync surface used by src/server/* on top of the synchronous
// SQLite API of a Durable Object (`ctx.storage.sql`), so the backend logic stays unchanged.

type SqlCursor = { toArray(): Record<string, unknown>[] };
type DurableStorage = {
  sql: { exec(query: string, ...bindings: unknown[]): SqlCursor };
  transactionSync<T>(fn: () => T): T;
};

function storage(): DurableStorage {
  const current = (globalThis as { __TP_STORAGE__?: DurableStorage }).__TP_STORAGE__;
  if (!current) {
    throw new Error('Durable Object SQLite storage is not initialised for this request.');
  }
  return current;
}

// Durable Object SQLite manages journaling, timeouts and foreign keys itself and rejects these.
const MANAGED_PRAGMAS = /PRAGMA\s+(?:journal_mode|busy_timeout|foreign_keys)\s*=\s*[A-Za-z0-9_]+\s*;?/gi;

class Statement {
  constructor(private readonly query: string) {}

  all(...params: unknown[]): Record<string, unknown>[] {
    return storage().sql.exec(this.query, ...params).toArray();
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    return this.all(...params)[0];
  }

  run(...params: unknown[]): { changes: number; lastInsertRowid: number } {
    const store = storage();
    store.sql.exec(this.query, ...params).toArray();
    const row = store.sql.exec('SELECT changes() AS changes').toArray()[0];
    return { changes: Number(row?.changes ?? 0), lastInsertRowid: 0 };
  }
}

export class DatabaseSync {
  // The path is ignored: every database in this Worker lives in the Durable Object's storage.
  constructor(_path?: string) {}

  exec(sql: string): void {
    const remaining = sql.replace(MANAGED_PRAGMAS, '').trim();
    if (!remaining) return;
    storage().sql.exec(remaining).toArray();
  }

  prepare(sql: string): Statement {
    return new Statement(sql);
  }

  transactionSync<T>(fn: () => T): T {
    return storage().transactionSync(fn);
  }

  close(): void {}
}
