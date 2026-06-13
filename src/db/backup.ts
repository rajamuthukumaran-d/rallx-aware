import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import { BackHandler, NativeModules } from 'react-native';

import { sqlite } from './client';

function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function exportDb(): Promise<void> {
  await sqlite.execute('PRAGMA wal_checkpoint(TRUNCATE)');

  const dbUri = toFileUri(sqlite.getDbPath());
  const destFile = new File(Paths.cache, `rallx-aware_backup_${todayIso()}.db`);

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

  const headerBuffer = await tempFile.arrayBuffer();
  const header = new TextDecoder().decode(new Uint8Array(headerBuffer).slice(0, 15));
  if (header !== 'SQLite format 3') {
    try { tempFile.delete(); } catch { /* ignore */ }
    throw new Error('The selected file is not a valid database backup.');
  }

  await tempFile.move(new File(dbUri), { overwrite: true });

  for (const suffix of ['-wal', '-shm']) {
    try {
      const sidecar = new File(dbUri + suffix);
      if (sidecar.exists) sidecar.delete();
    } catch {
      // non-fatal: stale WAL replayed against a compatible DB is benign
    }
  }

  sqlite.close();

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
