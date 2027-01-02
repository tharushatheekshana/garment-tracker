// Runs `fn` atomically. Node's node:sqlite uses explicit BEGIN/COMMIT/ROLLBACK; the Cloudflare
// Durable Object adapter exposes `transactionSync`, because DO SQLite forbids manual BEGIN/COMMIT.
type SqlLike = {
  exec(sql: string): unknown;
  transactionSync?: <T>(fn: () => T) => T;
};

export function runInTransaction<T>(db: SqlLike, fn: () => T): T {
  if (typeof db.transactionSync === 'function') {
    return db.transactionSync(fn);
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
