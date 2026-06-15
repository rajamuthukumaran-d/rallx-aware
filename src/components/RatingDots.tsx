import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
import React from 'react';
import { View, StyleSheet } from 'react-native';

interface RatingDotsProps { value: number; accent: string; size?: number; }

export function RatingDots({ value, accent, size = 8 }: RatingDotsProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[styles.dot, { width: size, height: size, borderRadius: size / 2,
          backgroundColor: n <= value ? accent : theme.colors.surfaceHi2 }]} />
      ))}
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: {},
});
