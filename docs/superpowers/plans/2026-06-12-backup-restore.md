# Backup & Restore Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users export the SQLite database as a raw `.db` file and restore it from a previously exported file, accessible via Settings → Data → Backup & Restore sheet.

**Architecture:** A pure-logic module `src/db/backup.ts` handles WAL checkpoint, file copy, share, and atomic restore. A new `BackupSheet` component provides the UI using the existing `Sheet` primitive. `SettingsScreen` is updated to open the sheet. `expo-updates` `reloadAsync()` restarts the JS bundle after restore so the new database is picked up cleanly.

**Tech Stack:** `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-updates`, `op-sqlite` (WAL checkpoint + `getDbPath`), existing `Sheet` / `Icon` / theme primitives.

> **No test suite is configured.** Each task includes a manual verification step instead of automated tests.

> **No git commits** — provide the suggested commit title and PR description (at the bottom of this doc) to the developer to commit when ready.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Create | `src/db/backup.ts` | `exportDb()` and `restoreDb(uri)` — all file-system logic, no React |
| Create | `src/features/settings/BackupSheet.tsx` | Bottom sheet UI — document picker, confirmation alert, loading states |
| Modify | `src/features/settings/SettingsScreen.tsx` | Open `BackupSheet` from the Data section row |

---

## Task 1: Install dependencies and rebuild

**Files:** `package.json` (auto-updated), native Android build

- [ ] **Step 1: Install the four new packages**

```bash
npx expo install expo-file-system expo-sharing expo-document-picker expo-updates
```

Expected: pnpm-lock.yaml updated, four packages appear in `package.json` dependencies.

- [ ] **Step 2: Rebuild the Android native app**

These are native modules — a JS-only reload is not enough after installation.

```bash
pnpm run android
```

Expected: app compiles and launches on the emulator/device without errors.

---

## Task 2: Create `src/db/backup.ts`

**Files:**
- Create: `src/db/backup.ts`

- [ ] **Step 1: Create the file with `exportDb`**

```typescript
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import { sqlite } from './client';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

export async function exportDb(): Promise<void> {
  await sqlite.execute('PRAGMA wal_checkpoint(TRUNCATE)');
  const dbUri = toFileUri(sqlite.getDbPath());
  const destPath = `${FileSystem.cacheDirectory}rallx-aware_backup_${todayIso()}.db`;
  await FileSystem.copyAsync({ from: dbUri, to: destPath });
  await Sharing.shareAsync(destPath, {
    mimeType: 'application/octet-stream',
    dialogTitle: 'Save backup',
  });
}
```

- [ ] **Step 2: Add `restoreDb` below `exportDb` in the same file**

```typescript
export async function restoreDb(pickedUri: string): Promise<void> {
  const dbUri = toFileUri(sqlite.getDbPath());
  const tempPath = `${FileSystem.cacheDirectory}rallx-restore.tmp`;

  // Write to temp first — if this throws, the live DB is untouched
  await FileSystem.copyAsync({ from: pickedUri, to: tempPath });

  // Atomic swap
  await FileSystem.moveAsync({ from: tempPath, to: dbUri });

  // Remove stale WAL/SHM so the new DB opens clean on reload
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${dbUri}${suffix}`;
    const info = await FileSystem.getInfoAsync(sidecar);
    if (info.exists) await FileSystem.deleteAsync(sidecar, { idempotent: true });
  }

  await Updates.reloadAsync();
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
pnpm run lint
```

Expected: no errors in `src/db/backup.ts`.

---

## Task 3: Create `src/features/settings/BackupSheet.tsx`

**Files:**
- Create: `src/features/settings/BackupSheet.tsx`

- [ ] **Step 1: Create the component**

```tsx
import { useState } from 'react';
import {
  View, Text, Pressable, StyleSheet,
  ActivityIndicator, Alert,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { useStyles, useTheme } from '@/hooks/use-theme';
import { ThemeColors } from '@/constants/theme';
import { exportDb, restoreDb } from '@/db/backup';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function BackupSheet({ open, onClose }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      await exportDb();
    } catch (e) {
      Alert.alert('Export failed', (e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  async function handleRestore() {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;

    const uri = result.assets[0].uri;

    await new Promise<void>((resolve) => {
      Alert.alert(
        'Replace all data?',
        'This will permanently replace everything in your journal with the selected backup. This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel', onPress: resolve },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: async () => {
              setRestoring(true);
              try {
                await restoreDb(uri);
              } catch (e) {
                setRestoring(false);
                Alert.alert('Restore failed', (e as Error).message);
              }
              resolve();
            },
          },
        ],
      );
    });
  }

  const busy = exporting || restoring;

  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.container}>
        <Text style={styles.title}>Backup & Restore</Text>

        <Pressable
          style={[styles.row, busy && styles.rowDisabled]}
          onPress={handleExport}
          disabled={busy}
        >
          <View style={[styles.iconWrap, { backgroundColor: theme.accentBg }]}>
            {exporting
              ? <ActivityIndicator size="small" color={theme.accent} />
              : <Icon name="up" size={20} color={theme.accent} />}
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>Export backup</Text>
            <Text style={styles.rowSub}>Saves a .db file you can share or store</Text>
          </View>
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>

        <Pressable
          style={[styles.row, busy && styles.rowDisabled]}
          onPress={handleRestore}
          disabled={busy}
        >
          <View style={[styles.iconWrap, { backgroundColor: theme.accentBg }]}>
            {restoring
              ? <ActivityIndicator size="small" color={theme.accent} />
              : <Icon name="restart" size={20} color={theme.accent} />}
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>Restore backup</Text>
            <Text style={styles.rowSub}>Replace all data from a .db backup file</Text>
          </View>
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    container: { padding: 20, paddingBottom: 32 },
    title: { fontSize: 17, fontWeight: '700', color: C.onSurface, marginBottom: 16 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: C.outlineDim,
    },
    rowDisabled: { opacity: 0.45 },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: { flex: 1 },
    rowLabel: { fontSize: 14.5, fontWeight: '600', color: C.onSurface },
    rowSub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
  });
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm run lint
```

Expected: no errors in `src/features/settings/BackupSheet.tsx`.

---

## Task 4: Wire `BackupSheet` into `SettingsScreen`

**Files:**
- Modify: `src/features/settings/SettingsScreen.tsx`

- [ ] **Step 1: Add the import at the top of the file**

Add after the existing settings sheet imports (around line 10):

```tsx
import { BackupSheet } from './BackupSheet';
```

- [ ] **Step 2: Add state for the sheet**

Add with the other `useState` declarations (around line 28):

```tsx
const [backupSheet, setBackupSheet] = useState(false);
```

- [ ] **Step 3: Replace the static Data row with a Pressable**

Find this block (lines 90–94):

```tsx
<SectionLabel accent={theme.accent}>Data</SectionLabel>
<View style={[cardStyle(theme), styles.row]}>
  <RowText label="Backup & sync" sub="Connected" />
  <Icon name="chevR" size={20} color={theme.colors.onFaint} />
</View>
```

Replace with:

```tsx
<SectionLabel accent={theme.accent}>Data</SectionLabel>
<Pressable onPress={() => setBackupSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
  <RowText label="Backup & Restore" sub="Export or restore your data" />
  <Icon name="chevR" size={20} color={theme.colors.onFaint} />
</Pressable>
```

- [ ] **Step 4: Add `<BackupSheet>` alongside the other sheets**

Add before the closing `</View>` at the bottom of the return (after `WeekStartSheet`):

```tsx
<BackupSheet open={backupSheet} onClose={() => setBackupSheet(false)} />
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
pnpm run lint
```

Expected: no errors.

---

## Task 5: Manual verification

- [ ] **Step 1: Verify export**

  1. Open the app → Settings → Data → Backup & Restore
  2. Tap **Export backup**
  3. The row should show a spinner briefly, then the native share sheet opens
  4. Save the file — confirm the filename is `rallx-aware_backup_YYYY-MM-DD.db`
  5. Tap cancel on the share sheet — no error should appear

- [ ] **Step 2: Verify restore**

  1. Open Settings → Data → Backup & Restore
  2. Tap **Restore backup**
  3. The system file picker opens — select the `.db` file exported in Step 1
  4. The confirmation alert appears: "Replace all data?"
  5. Tap **Cancel** — nothing happens
  6. Tap **Restore backup** again, pick the file, tap **Replace**
  7. The row shows a spinner briefly, then the app restarts
  8. After restart, data is intact (restored from the exported file)

- [ ] **Step 3: Verify error safety**

  1. Tap **Restore backup**, pick a non-`.db` file (e.g., an image)
  2. Confirm the replace — the restore should either succeed (SQLite will reject it on next open) or show a "Restore failed" alert
  3. App should NOT crash or lose existing data if the picked file is invalid

---

## Suggested Git Commit

**Title:**
```
feat(settings): add database backup and restore
```

**Body:**
```
Add backup and restore functionality under Settings → Data.

- Export: checkpoints WAL (TRUNCATE mode), copies rallx.db to cache,
  opens native share sheet with rallx-aware_backup_YYYY-MM-DD.db
- Restore: picks a .db file via document picker, shows confirmation
  alert, atomically swaps the DB file (temp → target), cleans up
  stale WAL/SHM sidecar files, then reloads the JS bundle via
  expo-updates so the new database is opened fresh
- New BackupSheet bottom sheet follows the existing Sheet pattern
- New packages: expo-file-system, expo-sharing, expo-document-picker,
  expo-updates
```

---

## Suggested PR Description

```markdown
## Summary

- Adds **Export backup**: checkpoints WAL, copies `rallx.db` to cache as `rallx-aware_backup_YYYY-MM-DD.db`, opens native share sheet
- Adds **Restore backup**: file picker → confirmation alert → atomic DB swap (temp-then-move) → stale WAL/SHM cleanup → `expo-updates` JS reload
- New `BackupSheet` bottom sheet wired to Settings → Data row
- New deps: `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-updates`

## Test plan

- [ ] Export produces a correctly named `.db` file and opens the share sheet
- [ ] Share sheet cancel does not show an error
- [ ] Restore picker cancel is a no-op
- [ ] Confirmation alert "Cancel" aborts the restore
- [ ] Confirmation alert "Replace" restores the DB and the app restarts cleanly
- [ ] Data is intact after restore from a valid backup
- [ ] Invalid file picked for restore shows an error alert without corrupting existing data
- [ ] Both rows are disabled (opacity 0.45) while an operation is in progress

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
