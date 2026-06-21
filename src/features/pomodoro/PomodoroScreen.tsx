import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon, IconName } from '@/components/Icon';
import { ProgressRing } from '@/components/ProgressRing';
import { PomoSettingsSheet } from './PomoSettingsSheet';
import { PomoInfoDialog } from './PomoInfoDialog';
import { usePomodoro } from './use-pomodoro';
import { cardStyle, BottomTabInset, ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { storage } from '@/storage';

export function PomodoroScreen() {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const timer = usePomodoro();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);

  const { secondsLeft, total, running, cycle, totalCycles, phase, toggle, restart, stop } = timer;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const progress = 1 - secondsLeft / total;
  const isBreak = phase === 'break';
  const ringColor = isBreak ? theme.colors.green : theme.accent;

  useEffect(() => {
    try {
      const raw = storage.getString('pomo_intro_seen');
      const seen = raw !== undefined && (JSON.parse(raw) as boolean) === true;
      if (!seen) setIntroVisible(true);
    } catch {
      setIntroVisible(true);
    }
  }, []);

  const handleIntroDismiss = () => {
    storage.set('pomo_intro_seen', JSON.stringify(true));
    setIntroVisible(false);
  };

  const alphaBadge = (
    <Pressable onPress={() => setIntroVisible(true)} style={styles.alphaBadge}>
      <Text style={styles.alphaBadgeText}>alpha</Text>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <Header
        title="Pomodoro"
        titleAddon={alphaBadge}
        action={
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Icon name="settings" size={22} color={theme.colors.onVar} />
          </Pressable>
        }
      />
      <View style={styles.body}>
        <View style={[styles.phasePill, { backgroundColor: isBreak ? theme.colors.greenDim : theme.accentFaint }]}>
          <View style={[styles.pulseDot, { backgroundColor: isBreak ? theme.colors.green : theme.accent }]} />
          <Text style={[styles.phaseText, { color: isBreak ? theme.colors.green : theme.accent }]}>
            {isBreak ? 'Break' : 'Work Session'} — Cycle {cycle} of {totalCycles}
          </Text>
        </View>

        <ProgressRing progress={progress} accent={ringColor} size={252} stroke={15}>
          <Text style={styles.countdown}>{mm}:{ss}</Text>
          <Text style={styles.status}>{running ? 'remaining' : 'paused'}</Text>
        </ProgressRing>

        <View style={styles.controls}>
          <RoundBtn icon="restart" label="Restart" onPress={restart} />
          <Pressable onPress={toggle}
            style={[styles.playBtn, { backgroundColor: ringColor }]}>
            <Icon name={running ? 'pause' : 'play'} size={34} color="#fff" />
          </Pressable>
          <RoundBtn icon="stop" label="Stop" onPress={stop} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: BottomTabInset + 24 }}>
        <View style={[cardStyle(theme), styles.configCard]}>
          <View style={[styles.configIcon, { backgroundColor: theme.accentFaint }]}>
            <Icon name="timer" size={22} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.configLabel}>Current preset</Text>
            <Text style={styles.configVal}>{timer.config.work} min work · {timer.config.brk} min break</Text>
          </View>
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Icon name="edit" size={20} color={theme.colors.onVar} />
          </Pressable>
        </View>
      </View>
      <PomoSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)}
        config={timer.config} onApply={timer.apply} />
      <PomoInfoDialog visible={introVisible} onDismiss={handleIntroDismiss} />
    </View>
  );
}

function RoundBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={styles.roundBtn}>
      <View style={styles.roundBtnCircle}>
        <Icon name={icon} size={22} color={theme.colors.onSurface} />
      </View>
      <Text style={styles.roundBtnLabel}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  alphaBadge: { backgroundColor: '#F59E0B', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'center' },
  alphaBadgeText: { fontSize: 10, fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: 0.5 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 30 },
  phasePill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999 },
  pulseDot: { width: 7, height: 7, borderRadius: 999 },
  phaseText: { fontSize: 13.5, fontWeight: '700' },
  countdown: { fontSize: 58, fontWeight: '700', color: C.onSurface, letterSpacing: -1, lineHeight: 60 },
  status: { fontSize: 13, color: C.onVar, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 6 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  playBtn: { width: 84, height: 84, borderRadius: 999, alignItems: 'center', justifyContent: 'center', elevation: 8 },
  roundBtn: { alignItems: 'center', gap: 7 },
  roundBtnCircle: { width: 56, height: 56, borderRadius: 999, backgroundColor: C.surfaceHi, alignItems: 'center', justifyContent: 'center' },
  roundBtnLabel: { fontSize: 11.5, color: C.onVar, fontWeight: '600' },
  configCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  configIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  configLabel: { fontSize: 11.5, fontWeight: '700', color: C.onFaint, textTransform: 'uppercase', letterSpacing: 0.5 },
  configVal: { fontSize: 15, fontWeight: '600', color: C.onSurface, marginTop: 2 },
});
