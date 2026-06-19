import { open } from '@op-engineering/op-sqlite';
import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import { BackHandler, NativeModules } from 'react-native';

import { sqlite, reopenDb } from './client';
import { localDateISO } from '@/utils/slotUtils';

function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

// Convert a file:// URI or bare path to a native filesystem path for op-sqlite's
// `location` parameter. Throws for content:// and other non-file schemes that
// op-sqlite cannot open.
function uriToNativePath(uri: string): string {
  if (uri.startsWith('file://')) {
    return decodeURIComponent(uri.slice(7)).replace(/\/$/, '');
  }
  if (uri.startsWith('/')) {
    return uri.replace(/\/$/, '');
  }
  throw new Error(`Unsupported URI scheme for database access: ${uri.split(':')[0]}://`);
}

export async function exportDb(): Promise<void> {
  const cpResult = await sqlite.execute('PRAGMA wal_checkpoint(TRUNCATE)');
  if (cpResult.rows[0] && Number(cpResult.rows[0]['busy']) !== 0) {
    throw new Error('Database is busy — please try again when no operations are in progress.');
  }

  const dbUri = toFileUri(sqlite.getDbPath());
  const destFile = new File(Paths.cache, `rallx-aware_backup_${localDateISO(new Date())}.rallxdb`);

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

  // Verify this is a Rallx Aware backup by querying the rallx_meta identity table.
  let validationDb: ReturnType<typeof open> | undefined;
  let isValidBackup = false;
  try {
    const tempNativePath = uriToNativePath(tempFile.uri);
    const cacheLocation = tempNativePath.substring(0, tempNativePath.lastIndexOf('/'));
    validationDb = open({ name: 'rallx-restore.tmp', location: cacheLocation });
    try {
      const result = validationDb.executeSync('SELECT app_id FROM rallx_meta LIMIT 1');
      const appId = result.rows[0]?.['app_id'];
      isValidBackup = appId === 'com.rallx.aware';
    } catch {
      isValidBackup = false;
    }
  } finally {
    try { validationDb?.close(); } catch { /* ignore */ }
  }

  if (!isValidBackup) {
    try { tempFile.delete(); } catch { /* ignore */ }
    throw new Error('This file is not a Rallx Aware backup. Only backups exported from this app can be restored.');
  }

  // Close the main connection before replacing the file.
  sqlite.close();

  try {
    await tempFile.move(new File(dbUri), { overwrite: true });
  } catch (err) {
    // Move failed — original DB file is still intact. Reopen so the app stays usable.
    reopenDb();
    throw new Error(
      `Restore failed during file replacement: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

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
