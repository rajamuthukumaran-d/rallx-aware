import React from 'react';
import { View, StyleSheet } from 'react-native';
import { C } from '@/constants/theme';

interface ProdDotsProps { value: number; accent: string; size?: number; }

export function ProdDots({ value, accent, size = 8 }: ProdDotsProps) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[styles.dot, { width: size, height: size, borderRadius: size / 2,
          backgroundColor: n <= value ? accent : C.surfaceHi2 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: {},
});
