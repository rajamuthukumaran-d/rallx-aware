import { open } from '@op-engineering/op-sqlite';
import { drizzle } from 'drizzle-orm/op-sqlite';

export let sqlite = open({ name: 'rallx.db' });

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    default_rating INTEGER DEFAULT 3,
    is_default INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )
`);

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note TEXT,
    rating INTEGER NOT NULL,
    entry_time TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL
  )
`);

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS entry_activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    ratio REAL NOT NULL
  )
`);

sqlite.execute(`
  CREATE UNIQUE INDEX IF NOT EXISTS entry_activities_entry_category_uniq
  ON entry_activities(entry_id, category_id)
`);

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS rallx_meta (
    app_id TEXT PRIMARY KEY,
    schema_version INTEGER NOT NULL
  )
`);

sqlite.execute(`
  INSERT OR IGNORE INTO rallx_meta (app_id, schema_version)
  VALUES ('com.rallx.aware', 1)
`);

function runMigrations() {
  try {
    const result = sqlite.executeSync(
      'SELECT schema_version FROM rallx_meta WHERE app_id = ?',
      ['com.rallx.aware'],
    );
    let version = (result.rows[0]?.['schema_version'] as number) ?? 0;
    // Each block MUST contain DDL statements before bumping the version.
    // Incrementing `version` in-memory keeps each step independent — a future developer
    // cannot ship a version bump without a corresponding migration block.
    if (version < 1) {
      // v1: initial schema — tables created via CREATE TABLE IF NOT EXISTS above.
      sqlite.executeSync(
        'UPDATE rallx_meta SET schema_version = 1 WHERE app_id = ?',
        ['com.rallx.aware'],
      );
      version = 1;
    }
    // Add future migrations as new `if (version < N) { /* DDL */; version = N; }` blocks.
  } catch {
    // Non-fatal: may fire before async DDL has committed on a fresh install.
  }
}

runMigrations();

export let db = drizzle(sqlite);

export function reopenDb(): void {
  sqlite = open({ name: 'rallx.db' });
  runMigrations();
  db = drizzle(sqlite);
}

// Transaction helpers that always reference the current `sqlite` binding, so they
// remain correct after reopenDb() replaces the module-level variable.
export function beginTransaction(): void { sqlite.executeSync('BEGIN'); }
export function commitTransaction(): void { sqlite.executeSync('COMMIT'); }
export function rollbackTransaction(): void { sqlite.executeSync('ROLLBACK'); }
