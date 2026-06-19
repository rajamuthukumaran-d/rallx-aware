import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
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

  const busy = exporting || restoring;

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportDb();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      Alert.alert('Export failed', error.message);
    } finally {
      setExporting(false);
    }
  };

  const handleRestore = async () => {
    let pickerResult;
    try {
      pickerResult = await DocumentPicker.getDocumentAsync({
        type: ['application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      Alert.alert('Could not open file', error.message);
      return;
    }

    if (pickerResult.canceled) return;

    const uri = pickerResult.assets[0].uri;

    await new Promise<void>((resolve) => {
      Alert.alert(
        'Replace all data?',
        'This will permanently replace everything in your journal with the selected backup. This cannot be undone.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(),
          },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: async () => {
              setRestoring(true);
              try {
                const { requiresManualRestart } = await restoreDb(uri);
                if (!requiresManualRestart) {
                  setRestoring(false);
                  return; // reload in flight — component tears down
                }
                setRestoring(false);
                onClose();
                Alert.alert('Restore complete', 'Please close and reopen the app to apply the backup.');
              } catch (err) {
                setRestoring(false);
                const error = err instanceof Error ? err : new Error(String(err));
                Alert.alert('Restore failed', error.message);
              } finally {
                resolve();
              }
            },
          },
        ],
      );
    });
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.container}>
        <Text style={styles.title}>Backup &amp; Restore</Text>

        {/* Export row */}
        <Pressable
          onPress={handleExport}
          disabled={busy}
          style={[styles.row, busy && styles.rowDisabled]}
        >
          <View style={[styles.iconWrap, { backgroundColor: theme.accentFaint }]}>
            {exporting ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : (
              <Icon name="up" size={20} color={theme.accent} />
            )}
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>Export backup</Text>
            <Text style={styles.rowSub}>Saves a .rallxdb file you can share or store</Text>
          </View>
          <Icon name="chevR" size={18} color={theme.colors.onFaint} />
        </Pressable>

        {/* Restore row */}
        <Pressable
          onPress={handleRestore}
          disabled={busy}
          style={[styles.row, busy && styles.rowDisabled]}
        >
          <View style={[styles.iconWrap, { backgroundColor: theme.accentFaint }]}>
            {restoring ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : (
              <Icon name="restart" size={20} color={theme.accent} />
            )}
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>Restore backup</Text>
            <Text style={styles.rowSub}>Replace all data from a .rallxdb backup file</Text>
          </View>
          <Icon name="chevR" size={18} color={theme.colors.onFaint} />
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
