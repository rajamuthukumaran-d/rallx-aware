import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Activity, getCatMap, CATEGORIES } from '@/data/mock-data';
import { C } from '@/constants/theme';

const CAT = getCatMap(CATEGORIES);

interface RatioBarProps {
  acts: Activity[];
  cats?: ReturnType<typeof getCatMap>;
  height?: number;
  radius?: number;
}

export function RatioBar({ acts, cats = CAT, height = 22, radius = 8 }: RatioBarProps) {
  return (
    <View style={[styles.bar, { height, borderRadius: radius }]}>
      {acts.map((a, i) => {
        const c = cats[a.cat];
        return (
          <View key={i} style={[styles.segment, {
            flex: a.ratio,
            backgroundColor: c ? c.color : C.outline,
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

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 10.5, fontWeight: '800', color: '#0b0c0f' },
});
