# Backup Restore Safeguard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent restoring a random SQLite file by embedding a `rallx_meta` identity table in the database and rejecting any backup that doesn't contain it with `app_id = 'com.rallx.aware'`.

**Architecture:** A `rallx_meta` table is created and seeded at DB initialisation time. On restore, a second read-only op-sqlite connection is opened against the temp file to query this table before the main connection is closed or the file is moved.

**Tech Stack:** op-sqlite (`@op-engineering/op-sqlite`), drizzle-orm, expo-file-system (new API — `File`, `FileMode`, `Paths`)

> **Note:** This project has no test suite yet (see CLAUDE.md). TDD steps are replaced with manual verification steps using the Expo dev server.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/db/schema.ts` | Modify | Add `rallxMeta` Drizzle table definition |
| `src/db/client.ts` | Modify | Add `CREATE TABLE IF NOT EXISTS rallx_meta` + seed `INSERT OR IGNORE` |
| `src/db/backup.ts` | Modify | Add metadata validation step inside `restoreDb` |

---

### Task 1: Add `rallxMeta` to schema.ts

**Files:**
- Modify: `src/db/schema.ts`

- [ ] **Step 1: Add the table definition**

Open `src/db/schema.ts`. After the `entryActivities` table and before the type exports, add:

```ts
export const rallxMeta = sqliteTable('rallx_meta', {
  appId:         text('app_id').primaryKey(),
  schemaVersion: integer('schema_version').notNull(),
});

export type RallxMeta    = typeof rallxMeta.$inferSelect;
export type NewRallxMeta = typeof rallxMeta.$inferInsert;
```

The full file after the change:

```ts
import { integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id:            integer('id').primaryKey({ autoIncrement: true }),
  name:          text('name').notNull().unique(),
  icon:          text('icon').notNull(),
  color:         text('color').notNull(),
  defaultRating: integer('default_rating').default(3),
  isDefault:     integer('is_default').default(0),
  sortOrder:     integer('sort_order').default(0),
  createdAt:     text('created_at').notNull(),
});

export const entries = sqliteTable('entries', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  note:      text('note'),
  rating:    integer('rating').notNull(),
  entryTime: text('entry_time').notNull(),
  source:    text('source').default('manual').notNull(),
  createdAt: text('created_at').notNull(),
});

export const entryActivities = sqliteTable('entry_activities', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  entryId:    integer('entry_id').notNull(),
  categoryId: integer('category_id').notNull(),
  ratio:      real('ratio').notNull(),
}, (t) => [
  uniqueIndex('entry_activities_entry_category_uniq').on(t.entryId, t.categoryId),
]);

export const rallxMeta = sqliteTable('rallx_meta', {
  appId:         text('app_id').primaryKey(),
  schemaVersion: integer('schema_version').notNull(),
});

export type Category         = typeof categories.$inferSelect;
export type NewCategory      = typeof categories.$inferInsert;
export type Entry            = typeof entries.$inferSelect;
export type NewEntry         = typeof entries.$inferInsert;
export type EntryActivity    = typeof entryActivities.$inferSelect;
export type NewEntryActivity = typeof entryActivities.$inferInsert;
export type RallxMeta        = typeof rallxMeta.$inferSelect;
export type NewRallxMeta     = typeof rallxMeta.$inferInsert;
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm exec tsc --noEmit
```

Expected: no errors.

---

### Task 2: Create and seed `rallx_meta` in client.ts

**Files:**
- Modify: `src/db/client.ts`

- [ ] **Step 1: Add CREATE TABLE and seed INSERT**

Open `src/db/client.ts`. After the existing `entry_activities` unique index `execute` call and before `export const db = drizzle(sqlite)`, add:

```ts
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
```

The full file after the change:

```ts
import { open } from '@op-engineering/op-sqlite';
import { drizzle } from 'drizzle-orm/op-sqlite';

export const sqlite = open({ name: 'rallx.db' });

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

export const db = drizzle(sqlite);
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Verify table and seed are created at app start**

Start the dev server and open the app on Android:

```bash
pnpm run android
```

The app should launch without errors. The `rallx_meta` table is created and seeded on first open of this version. No visible UI change — this is a silent DB migration.

---

### Task 3: Validate `rallx_meta` in `restoreDb`

**Files:**
- Modify: `src/db/backup.ts`

- [ ] **Step 1: Add the `open` import**

Open `src/db/backup.ts`. The first line of imports is:

```ts
import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import { BackHandler, NativeModules } from 'react-native';

import { sqlite } from './client';
import { localDateISO } from '@/utils/slotUtils';
```

Add one import so the top of the file becomes:

```ts
import { open } from '@op-engineering/op-sqlite';
import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import { BackHandler, NativeModules } from 'react-native';

import { sqlite } from './client';
import { localDateISO } from '@/utils/slotUtils';
```

- [ ] **Step 2: Replace `restoreDb` with the validated version**

Replace the entire `restoreDb` function with:

```ts
export async function restoreDb(pickedUri: string): Promise<{ requiresManualRestart: boolean }> {
  if (!pickedUri) throw new Error('No file URI provided for restore');

  const dbUri = toFileUri(sqlite.getDbPath());
  const tempFile = new File(Paths.cache, 'rallx-restore.tmp');

  await new File(pickedUri).copy(tempFile, { overwrite: true });

  const handle = tempFile.open(FileMode.ReadOnly);
  const headerBytes = handle.readBytes(16);
  handle.close();
  const header = new TextDecoder().decode(headerBytes.slice(0, 15));
  if (header !== 'SQLite format 3') {
    try { tempFile.delete(); } catch { /* ignore */ }
    throw new Error('The selected file is not a valid database backup.');
  }

  // Verify this is a Rallx Aware backup by querying the rallx_meta identity table.
  let validationDb: ReturnType<typeof open> | undefined;
  try {
    validationDb = open({ name: 'rallx-restore.tmp', location: Paths.cache });
    const result = validationDb.execute('SELECT app_id FROM rallx_meta LIMIT 1');
    const appId = result.rows[0]?.['app_id'];
    if (appId !== 'com.rallx.aware') throw new Error('app_id mismatch');
  } catch {
    try { tempFile.delete(); } catch { /* ignore */ }
    throw new Error('This file is not a Rallx Aware backup. Only backups exported from this app can be restored.');
  } finally {
    try { validationDb?.close(); } catch { /* ignore */ }
  }

  // Close the main connection before replacing the file.
  sqlite.close();

  await tempFile.move(new File(dbUri), { overwrite: true });

  for (const suffix of ['-wal', '-shm']) {
    try {
      const sidecar = new File(dbUri + suffix);
      if (sidecar.exists) sidecar.delete();
    } catch {
      // non-fatal: stale WAL replayed against a compatible DB is benign
    }
  }

  if (__DEV__) {
    NativeModules.DevSettings?.reload?.();
    return { requiresManualRestart: false };
  }

  if (Updates.isEnabled) {
    try {
      await Updates.reloadAsync();
      return { requiresManualRestart: false };
    } catch {
      // reloadAsync failed; fall through to manual restart
    }
  }

  BackHandler.exitApp();
  return { requiresManualRestart: true };
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
pnpm exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Manual — test restore with a random SQLite file**

1. Create any SQLite file on your computer (e.g. an empty DB from DB Browser for SQLite or any other app).
2. Send it to the Android device / emulator.
3. In the app: Settings → Backup & Restore → Restore backup → pick that file → confirm.

Expected: `Alert` titled **"Restore failed"** with message:
> `"This file is not a Rallx Aware backup. Only backups exported from this app can be restored."`

The app data must be unchanged after dismissing.

- [ ] **Step 5: Manual — test restore with a valid Rallx Aware backup**

1. In the app: Settings → Backup & Restore → Export backup → save the `.db` file.
2. Restore that same file: Settings → Backup & Restore → Restore backup → pick the exported file → confirm.

Expected: app reloads (dev) or restarts (production) successfully with data intact.

- [ ] **Step 6: Manual — test restore with a non-SQLite file (existing behaviour)**

Pick any non-SQLite file (e.g. a `.txt` or `.jpg`).

Expected: `Alert` titled **"Restore failed"** with message:
> `"The selected file is not a valid database backup."`

This is the existing header check — confirm it still works after the refactor.
