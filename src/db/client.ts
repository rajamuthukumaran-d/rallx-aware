import { open } from '@op-engineering/op-sqlite';
import { drizzle } from 'drizzle-orm/op-sqlite';

export const sqlite = open({ name: 'rallx.db' });

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    default_productivity INTEGER DEFAULT 3,
    is_default INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )
`);

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note TEXT,
    productivity INTEGER NOT NULL,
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

export const db = drizzle(sqlite);
