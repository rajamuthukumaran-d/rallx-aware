import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { ThemeColors } from '@/constants/theme';

interface PomoInfoDialogProps {
  visible: boolean;
  onDismiss: () => void;
}

export function PomoInfoDialog({ visible, onDismiss }: PomoInfoDialogProps) {
  const styles = useStyles(createStyles);
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onDismiss}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Heads up — this is experimental</Text>
          <Text style={styles.body}>
            The Pomodoro timer is in alpha. It uses a scheduled system notification
            to alert you when a session ends, instead of a persistent foreground
            service — so it uses far fewer resources.
          </Text>
          <Text style={[styles.body, { marginTop: 12 }]}>
            On Android, if there's already a Rallx notification visible in your
            notification drawer, the OS may suppress the alert sound for new ones.{' '}
            <Text style={[styles.body, styles.bold]}>
              Clear existing Rallx notifications before starting a session
            </Text>
            {' '}if you want to hear the alarm.
          </Text>
          <Pressable
            onPress={onDismiss}
            style={[styles.btn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.btnText}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    card: {
      backgroundColor: C.surface,
      borderRadius: 20,
      padding: 24,
      width: '100%',
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: C.onSurface,
      marginBottom: 14,
    },
    body: {
      fontSize: 14,
      color: C.onVar,
      lineHeight: 21,
    },
    bold: {
      fontWeight: '700',
      color: C.onSurface,
    },
    btn: {
      marginTop: 22,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
    },
    btnText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#fff',
    },
  });
