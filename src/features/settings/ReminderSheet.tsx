import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { cardStyle, ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

export interface ReminderValue {
  startH: number;
  startAmpm: 'AM' | 'PM';
  endH: number;
  endAmpm: 'AM' | 'PM';
  repeat: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  value: ReminderValue;
  onApply: (v: ReminderValue) => void;
}

function to24h(h: number, ampm: 'AM' | 'PM'): number {
  if (ampm === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

export function ReminderSheet({ open, onClose, value, onApply }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [startH, setStartH] = useState(value.startH);
  const [startAmpm, setStartAmpm] = useState<'AM' | 'PM'>(value.startAmpm);
  const [endH, setEndH] = useState(value.endH);
  const [endAmpm, setEndAmpm] = useState<'AM' | 'PM'>(value.endAmpm);
  const [repeat, setRepeat] = useState(value.repeat);

  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setStartH(value.startH);
      setStartAmpm(value.startAmpm);
      setEndH(value.endH);
      setEndAmpm(value.endAmpm);
      setRepeat(value.repeat);
    }
  }

  const wrap = (v: number, lo: number, hi: number) => (v > hi ? lo : v < lo ? hi : v);
  const rangeError = to24h(endH, endAmpm) <= to24h(startH, startAmpm);

  return (
    <Sheet open={open} onClose={onClose} maxH={600}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Reminder time</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={[cardStyle(theme), styles.timeWheel]}>
          <View style={styles.pickerGroup}>
            <Text style={[styles.rangeLabel, { color: theme.colors.onVar }]}>FROM</Text>
            <HourPicker
              h={startH}
              ampm={startAmpm}
              onH={(v) => setStartH(wrap(v, 1, 12))}
              onAmpm={setStartAmpm}
            />
          </View>

          <Icon name="chevR" size={22} color={theme.colors.onFaint} style={{ marginTop: 24 }} />

          <View style={styles.pickerGroup}>
            <Text style={[styles.rangeLabel, { color: theme.colors.onVar }]}>TO</Text>
            <HourPicker
              h={endH}
              ampm={endAmpm}
              onH={(v) => setEndH(wrap(v, 1, 12))}
              onAmpm={setEndAmpm}
            />
          </View>
        </View>

        {rangeError && (
          <Text style={styles.errorText}>End time must be after start time</Text>
        )}

        <Text style={styles.repeatLabel}>Repeat</Text>
        <View style={styles.repeatRow}>
          {['Every day', 'Weekdays', 'Weekends'].map((r) => (
            <Pressable
              key={r}
              onPress={() => setRepeat(r)}
              style={[
                styles.repeatBtn,
                {
                  borderColor: repeat === r ? theme.accent : theme.colors.outline,
                  backgroundColor: repeat === r ? theme.accentFaint : 'transparent',
                },
              ]}
            >
              <Text style={[styles.repeatTxt, { color: repeat === r ? theme.accent : theme.colors.onVar }]}>
                {r}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => {
            if (rangeError) return;
            onApply({ startH, startAmpm, endH, endAmpm, repeat });
            onClose();
          }}
          style={[styles.saveBtn, { backgroundColor: rangeError ? theme.colors.surfaceHi : theme.accent }]}
        >
          <Text style={styles.saveTxt}>Save</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function HourPicker({
  h,
  ampm,
  onH,
  onAmpm,
}: {
  h: number;
  ampm: 'AM' | 'PM';
  onH: (h: number) => void;
  onAmpm: (ampm: 'AM' | 'PM') => void;
}) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <TimeColumn
        value={String(h).padStart(2, '0')}
        up={() => onH(h + 1)}
        down={() => onH(h - 1)}
        accent={theme.accent}
      />
      <View style={styles.ampmGroup}>
        {(['AM', 'PM'] as const).map((p) => (
          <Pressable
            key={p}
            onPress={() => onAmpm(p)}
            style={[
              styles.ampmBtn,
              { backgroundColor: ampm === p ? theme.accent : theme.colors.surfaceHi },
            ]}
          >
            <Text style={[styles.ampmTxt, { color: ampm === p ? '#fff' : theme.colors.onVar }]}>
              {p}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function TimeColumn({
  value,
  up,
  down,
  accent,
}: {
  value: string;
  up: () => void;
  down: () => void;
  accent: string;
}) {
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

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
    closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    timeWheel: {
      padding: 18,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'center',
      gap: 16,
      marginBottom: 10,
    },
    pickerGroup: { alignItems: 'center', gap: 6 },
    rangeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
    timeVal: { fontSize: 40, fontWeight: '800', color: C.onSurface, lineHeight: 42 },
    ampmGroup: { flexDirection: 'row', gap: 6 },
    ampmBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
    ampmTxt: { fontSize: 13, fontWeight: '700' },
    errorText: { fontSize: 12.5, color: C.error, textAlign: 'center', marginBottom: 10 },
    repeatLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: C.onVar,
      marginTop: 16,
      marginBottom: 10,
      letterSpacing: 0.2,
    },
    repeatRow: { flexDirection: 'row', gap: 8 },
    repeatBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
    repeatTxt: { fontSize: 12.5, fontWeight: '700' },
    saveBtn: { marginTop: 22, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
    saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
  });
