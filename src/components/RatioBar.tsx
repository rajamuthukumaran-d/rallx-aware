import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Activity } from '@/data/mock-data';
import type { Category } from '@/db/schema';

type CatMap = Record<string, Category>;

interface RatioBarProps {
  acts: Activity[];
  cats?: CatMap;
  height?: number;
  radius?: number;
}

export function RatioBar({ acts, cats = {}, height = 22, radius = 8 }: RatioBarProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={[styles.bar, { height, borderRadius: radius }]}>
      {acts.map((a, i) => {
        const c = cats[a.cat];
        return (
          <View key={i} style={[styles.segment, {
            flex: a.ratio,
            backgroundColor: c ? c.color : theme.colors.outline,
            borderTopLeftRadius: i === 0 ? radius : 0,
            borderBottomLeftRadius: i === 0 ? radius : 0,
            borderTopRightRadius: i === acts.length - 1 ? radius : 0,
            borderBottomRightRadius: i === acts.length - 1 ? radius : 0,
          }]}>
            {a.ratio >= 0.14 && (
              <Text style={styles.pct}>{Math.round(a.ratio * 100)}%</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  bar: { flexDirection: 'row', overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 10.5, fontWeight: '800', color: '#0b0c0f' },
});
