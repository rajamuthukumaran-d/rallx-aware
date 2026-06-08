import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { cardStyle as cs , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

interface StepperProps {
  label: string; unit?: string; value: number; setValue: (v: number) => void;
  min: number; max: number; step: number;
}

export function Stepper({ label, unit, value, setValue, min, max, step }: StepperProps) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  return (
    <View style={[cs(theme), styles.row]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <Pressable onPress={() => setValue(Math.max(min, value - step))}
          style={[styles.btn, { borderColor: theme.colors.outline }]}>
          <Text style={[styles.btnText, { color: theme.accent }]}>－</Text>
        </Pressable>
        <Text style={styles.value}>
          {value}{unit ? <Text style={styles.unit}> {unit}</Text> : null}
        </Text>
        <Pressable onPress={() => setValue(Math.min(max, value + step))}
          style={[styles.btn, { borderColor: theme.colors.outline }]}>
          <Text style={[styles.btnText, { color: theme.accent }]}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  row: { padding: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 11 },
  label: { flex: 1, fontSize: 15, fontWeight: '600', color: C.onSurface },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  btn: { width: 32, height: 32, borderRadius: 999, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 18, fontWeight: '700', lineHeight: 20 },
  value: { minWidth: 56, textAlign: 'center', fontSize: 16, fontWeight: '700',
    color: C.onSurface },
  unit: { fontSize: 12, color: C.onFaint, fontWeight: '600' },
});
