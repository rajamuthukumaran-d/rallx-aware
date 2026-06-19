# Backup Restore Safeguard — Design Spec

**Date:** 2026-06-17
**Status:** Approved

## Problem

`restoreDb` in `src/db/backup.ts` validates only the 16-byte SQLite header. Any valid SQLite file — from a different app, a test database, or a random tool — passes this check and gets written over the user's journal data. After restart the app is in a broken state because the expected tables don't exist.

## Goal

Reject any file that is not a Rallx Aware backup before the restore is committed. Existing backups (made before this change) are also rejected — users must re-export after updating.

## Design

### 1. `rallx_meta` table

A new table is added to the database as the app identity marker.

**Schema** (`src/db/schema.ts`):

```ts
export const rallxMeta = sqliteTable('rallx_meta', {
  appId:         text('app_id').primaryKey(),
  schemaVersion: integer('schema_version').notNull(),
});
```

**Creation and seed** (`src/db/client.ts`), alongside existing `CREATE TABLE IF NOT EXISTS` statements:

```sql
CREATE TABLE IF NOT EXISTS rallx_meta (
  app_id TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL
);

INSERT OR IGNORE INTO rallx_meta (app_id, schema_version)
VALUES ('com.rallx.aware', 1);
```

The table is seeded once at DB creation. It is included automatically in every `.db` export — no changes to `exportDb`.

### 2. Restore validation (`src/db/backup.ts`)

After the existing SQLite header check passes and before closing the main DB connection, the temp file is opened as a second read-only op-sqlite connection and queried for the marker.

**Steps added between the header check and `sqlite.close()`:**

1. Derive the cache directory path (strip `file://` from `Paths.cache` if present).
2. Open temp DB: `open({ name: 'rallx-restore.tmp', location: cacheDir })`.
3. Run `SELECT app_id FROM rallx_meta LIMIT 1`.
4. If the query throws or returns no rows or `app_id !== 'com.rallx.aware'`: close the temp connection, delete the temp file, throw:
   > `"This file is not a Rallx Aware backup. Only backups exported from this app can be restored."`
5. Close the temp connection.
6. Continue with the existing `sqlite.close()` → rename → WAL cleanup → reload flow.

### 3. User-facing error

The error propagates to `BackupSheet.tsx` via the existing `catch` block, which shows it in an `Alert.alert('Restore failed', error.message)` — no UI changes needed.

## Files Changed

| File | Change |
|------|--------|
| `src/db/schema.ts` | Add `rallxMeta` table definition |
| `src/db/client.ts` | Add `CREATE TABLE` + seed `INSERT OR IGNORE` |
| `src/db/backup.ts` | Add metadata validation step in `restoreDb` |

`src/features/settings/BackupSheet.tsx` — no changes.

## Out of Scope

- Schema version migration checks (can be added later when `schema_version` increments).
- Showing a "re-export required" hint in the UI beyond the error message.
