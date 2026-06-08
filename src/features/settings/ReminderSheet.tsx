/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { cardStyle , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

export interface ReminderValue { h: number; m: number; ampm: 'AM' | 'PM'; repeat: string; }
interface Props { open: boolean; onClose: () => void; value: ReminderValue; onApply: (v: ReminderValue) => void; }

export function ReminderSheet({ open, onClose, value, onApply }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [h, setH] = useState(value.h);
  const [m, setM] = useState(value.m);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(value.ampm);
  const [repeat, setRepeat] = useState(value.repeat);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setH(value.h); setM(value.m); setAmpm(value.ampm); setRepeat(value.repeat); } }, [open]);

  const wrap = (v: number, lo: number, hi: number) => v > hi ? lo : v < lo ? hi : v;

  return (
    <Sheet open={open} onClose={onClose} maxH={560}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Reminder time</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={[cardStyle(theme), styles.timeWheel]}>
          <TimeColumn value={String(h).padStart(2, '0')} up={() => setH(wrap(h + 1, 1, 12))} down={() => setH(wrap(h - 1, 1, 12))} accent={theme.accent} />
          <Text style={styles.colon}>:</Text>
          <TimeColumn value={String(m).padStart(2, '0')} up={() => setM(wrap(m + 5, 0, 55))} down={() => setM(wrap(m - 5, 0, 55))} accent={theme.accent} />
          <View style={styles.ampmGroup}>
            {(['AM', 'PM'] as const).map((p) => (
              <Pressable key={p} onPress={() => setAmpm(p)}
                style={[styles.ampmBtn, { backgroundColor: ampm === p ? theme.accent : theme.colors.surfaceHi }]}>
                <Text style={[styles.ampmTxt, { color: ampm === p ? '#fff' : theme.colors.onVar }]}>{p}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Text style={styles.repeatLabel}>Repeat</Text>
        <View style={styles.repeatRow}>
          {['Every day', 'Weekdays', 'Weekends'].map((r) => (
            <Pressable key={r} onPress={() => setRepeat(r)}
              style={[styles.repeatBtn, {
                borderColor: repeat === r ? theme.accent : theme.colors.outline,
                backgroundColor: repeat === r ? theme.accentFaint : 'transparent',
              }]}>
              <Text style={[styles.repeatTxt, { color: repeat === r ? theme.accent : theme.colors.onVar }]}>{r}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable onPress={() => { onApply({ h, m, ampm, repeat }); onClose(); }}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.saveTxt}>Save</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function TimeColumn({ value, up, down, accent }: { value: string; up: () => void; down: () => void; accent: string }) {
  const styles = useStyles(createStyles);
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Pressable onPress={up}>
        <Icon name="chevU" size={20} color={accent} />
      </Pressable>
      <Text style={styles.timeVal}>{value}</Text>
      <Pressable onPress={down}>
        <Icon name="chevD" size={20} color={accent} />
      </Pressable>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  timeWheel: { padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 16 },
  colon: { fontSize: 34, fontWeight: '800', color: C.onFaint, paddingBottom: 2 },
  timeVal: { fontSize: 40, fontWeight: '800', color: C.onSurface, lineHeight: 42 },
  ampmGroup: { flexDirection: 'column', gap: 6, marginLeft: 6 },
  ampmBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  ampmTxt: { fontSize: 14, fontWeight: '700' },
  repeatLabel: { fontSize: 12.5, fontWeight: '700', color: C.onVar, marginBottom: 10, letterSpacing: 0.2 },
  repeatRow: { flexDirection: 'row', gap: 8 },
  repeatBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  repeatTxt: { fontSize: 12.5, fontWeight: '700' },
  saveBtn: { marginTop: 22, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
