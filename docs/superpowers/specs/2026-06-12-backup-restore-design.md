# Backup & Restore — Design Spec

**Date:** 2026-06-12
**Branch:** feat/backup
**Scope:** Export the SQLite database as a raw `.db` file; restore it from a user-picked file; trigger via Settings → Data → Backup & Restore sheet.

---

## 1. Overview

Users can export their entire journal database as a single `.db` file and restore it later. MMKV preferences are excluded — export/restore covers structured data only (entries, categories, entry_activities, Pomodoro sessions).

---

## 2. New Dependencies

| Package | Version | Purpose |
|---|---|---|
| `expo-file-system` | SDK 56 compatible | Copy DB to cache dir (export) and overwrite DB path (restore) |
| `expo-sharing` | SDK 56 compatible | Native share sheet for export |
| `expo-document-picker` | SDK 56 compatible | System file picker for restore |

`expo-updates` is already present — used for `Updates.reloadAsync()` on restore.

---

## 3. File Structure

```
src/
  db/
    backup.ts                          ← NEW: pure async export/restore logic
  features/
    settings/
      BackupSheet.tsx                  ← NEW: bottom sheet UI
      SettingsScreen.tsx               ← MODIFIED: wire up BackupSheet
```

---

## 4. `src/db/backup.ts`

Two exported functions, no React dependencies.

### `exportDb()`

```
1. sqlite.execute('PRAGMA wal_checkpoint(TRUNCATE)')
2. dbPath = sqlite.getDbPath()
3. destName = `rallx-aware_backup_${YYYY-MM-DD}.db`
4. destPath = FileSystem.cacheDirectory + destName
5. FileSystem.copyAsync({ from: dbPath, to: destPath })
6. Sharing.shareAsync(destPath, { mimeType: 'application/octet-stream', dialogTitle: 'Save backup' })
```

### `restoreDb(pickedUri: string)`

Atomic: write to a temp path first, then move to DB path — a failed copy never touches the live DB.

```
1. tempPath = FileSystem.cacheDirectory + 'rallx-restore.tmp'
2. FileSystem.copyAsync({ from: pickedUri, to: tempPath })
3. FileSystem.moveAsync({ from: tempPath, to: dbPath })
4. Updates.reloadAsync()
```

`dbPath` is derived at call-time via `sqlite.getDbPath()` (same instance exported from `src/db/client.ts`).

---

## 5. `src/features/settings/BackupSheet.tsx`

Uses the existing `Sheet` component. Two action rows:

| Row | Icon | Label | Sub-label |
|---|---|---|---|
| Export | download/share icon | Export backup | Saves a `.db` file you can share or store |
| Restore | upload icon | Restore backup | Replace all data from a `.db` backup file |

**States per row:**
- Idle — tappable `Pressable`
- Loading — spinner, row disabled
- Error — `Alert.alert` with message; row returns to idle

**Restore confirmation dialog** (shown before restore runs):
- Title: `"Replace all data?"`
- Body: `"This will permanently replace everything in your journal with the selected backup. This cannot be undone."`
- Buttons: `Cancel` (safe) / `Replace` (destructive)

---

## 6. `src/features/settings/SettingsScreen.tsx` Changes

- Line 91–94: change `<View>` → `<Pressable onPress={() => setBackupSheet(true)}>` 
- Sub-label: `"Connected"` → `"Export or restore your data"`
- Add `backupSheet` state and `<BackupSheet>` at the bottom of the return

---

## 7. WAL Handling

The DB has WAL mode enabled. `PRAGMA wal_checkpoint(TRUNCATE)` is used instead of `FULL` because `TRUNCATE` additionally zeroes the WAL file after checkpointing, ensuring the copied `.db` file is fully self-contained with no dependency on an accompanying `-wal` file.

---

## 8. Error Handling

| Scenario | Behaviour |
|---|---|
| Export: share cancelled by user | No error — `Sharing.shareAsync` resolves normally |
| Export: file system error | `Alert.alert('Export failed', error.message)` |
| Restore: picker cancelled | No-op (check `DocumentPicker` cancelled result) |
| Restore: copy fails mid-write | Temp file copy fails before move — live DB untouched |
| Restore: move fails | Live DB untouched; show error alert |

---

## 9. Out of Scope

- MMKV preferences export/restore
- Cloud sync or scheduled backups
- Backup encryption
- iOS-specific iCloud Drive integration
