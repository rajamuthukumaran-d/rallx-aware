import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import { BackHandler, NativeModules } from 'react-native';

import { sqlite } from './client';
import { localDateISO } from '@/utils/slotUtils';

function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

export async function exportDb(): Promise<void> {
  const cpResult = await sqlite.execute('PRAGMA wal_checkpoint(TRUNCATE)');
  if (cpResult.rows[0] && Number(cpResult.rows[0]['busy']) !== 0) {
    throw new Error('Database is busy — please try again when no operations are in progress.');
  }

  const dbUri = toFileUri(sqlite.getDbPath());
  const destFile = new File(Paths.cache, `rallx-aware_backup_${localDateISO(new Date())}.db`);

  await new File(dbUri).copy(destFile, { overwrite: true });

  try {
    await Sharing.shareAsync(destFile.uri, {
      mimeType: 'application/octet-stream',
      dialogTitle: 'Save backup',
    });
  } finally {
    try { destFile.delete(); } catch { /* ignore cleanup errors */ }
  }
}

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

  // Close the connection before replacing the file so SQLite cannot write
  // to the new DB path during the rename.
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

  // Dev build (Metro): reload the JS bundle in-process — reinitialises client.ts
  // and opens the new DB without closing the app.
  if (__DEV__) {
    NativeModules.DevSettings?.reload?.();
    return { requiresManualRestart: false };
  }

  // Production standalone build: reload from embedded bundle.
  if (Updates.isEnabled) {
    try {
      await Updates.reloadAsync();
      return { requiresManualRestart: false };
    } catch {
      // reloadAsync failed; fall through to manual restart
    }
  }

  // Last resort: finish the activity so the process is at least not foregrounded.
  BackHandler.exitApp();
  return { requiresManualRestart: true };
}
