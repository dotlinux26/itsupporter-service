import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/** Test-only adapter: execute the production SQL against isolated Node SQLite, never the app database. */
export function createMemoryDatabase() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = OFF');
  const migrationDirectory = fileURLToPath(new URL('../../migrations/', import.meta.url));
  for (const name of readdirSync(migrationDirectory).filter((file) => file.endsWith('.sql')).sort()) {
    raw.exec(readFileSync(path.join(migrationDirectory, name), 'utf8'));
  }
  raw.exec('PRAGMA foreign_keys = ON');
  let savepointSequence = 0;
  const db = {
    prepare: (sql: string) => raw.prepare(sql),
    exec: (sql: string) => raw.exec(sql),
    transaction<T>(fn: () => T) {
      const execute = (mode: string): T => {
        const nested = raw.isTransaction;
        const savepoint = `test_transaction_${++savepointSequence}`;
        raw.exec(nested ? `SAVEPOINT ${savepoint}` : `BEGIN ${mode}`);
        try {
          const value = fn();
          raw.exec(nested ? `RELEASE SAVEPOINT ${savepoint}` : 'COMMIT');
          return value;
        } catch (error) {
          if (nested) { raw.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`); raw.exec(`RELEASE SAVEPOINT ${savepoint}`); }
          else raw.exec('ROLLBACK');
          throw error;
        }
      };
      const run = () => execute('DEFERRED');
      return Object.assign(run, { immediate: () => execute('IMMEDIATE'), deferred: run, exclusive: () => execute('EXCLUSIVE') });
    },
  };
  return { db, raw, close: () => raw.close() };
}
