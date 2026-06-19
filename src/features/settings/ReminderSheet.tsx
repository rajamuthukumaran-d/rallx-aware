import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { HourRangeSlider, formatHour } from '@/components/HourRangeSlider';
import { cardStyle, ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

export interface ReminderValue {
  startHour: number;
  endHour: number;
  repeat: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  value: ReminderValue;
  onApply: (v: ReminderValue) => void;
}

export function ReminderSheet({ open, onClose, value, onApply }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [startHour, setStartHour] = useState(value.startHour);
  const [endHour, setEndHour] = useState(value.endHour);
  const [repeat, setRepeat] = useState(value.repeat);

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setStartHour(value.startHour);
      setEndHour(value.endHour);
      setRepeat(value.repeat);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} maxH={420}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Reminder time</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={[cardStyle(theme), styles.sliderCard]}>
          <Text style={[styles.rangeValue, { color: theme.accent }]}>
            {formatHour(startHour)} → {formatHour(endHour)}
          </Text>
          <HourRangeSlider
            startHour={startHour}
            endHour={endHour}
            onChange={(s, e) => { setStartHour(s); setEndHour(e); }}
          />
          <View style={styles.axisRow}>
            <Text style={[styles.axisLabel, { color: theme.colors.onFaint }]}>12 AM</Text>
            <Text style={[styles.axisLabel, { color: theme.colors.onFaint }]}>11 PM</Text>
          </View>
        </View>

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
            onApply({ startHour, endHour, repeat });
            onClose();
          }}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}
        >
          <Text style={styles.saveTxt}>Save</Text>
        </Pressable>
      </View>
    </Sheet>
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
    sliderCard: {
      padding: 18,
      marginBottom: 10,
    },
    rangeValue: {
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: 14,
    },
    axisRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
    },
    axisLabel: { fontSize: 10 },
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
