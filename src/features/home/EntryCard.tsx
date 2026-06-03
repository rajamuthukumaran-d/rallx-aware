import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Entry, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { C, cardStyle, dm } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CategoryChip } from '@/components/CategoryChip';
import { ProdDots } from '@/components/ProdDots';
import { RatioBar } from '@/components/RatioBar';

export function EntryCard({ e }: { e: Entry }) {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  const m = dm(theme.density);
  const multi = e.acts.length > 1;
  return (
    <View style={[cardStyle(theme), { padding: m.pad, gap: 10 }]}>
      <View style={styles.row}>
        <Text style={styles.slot}>{e.start}–{e.end} {e.ampm}</Text>
        <ProdDots value={e.prod} accent={theme.accent} />
      </View>
      <View style={styles.chips}>
        {e.acts.map((a, i) => {
          const c = CAT[a.cat];
          return c ? <CategoryChip key={i} catObj={c} size="sm" /> : null;
        })}
      </View>
      {multi && <RatioBar acts={e.acts} height={20} />}
      <Text style={[styles.note, { fontSize: m.noteFontSize }]}>{e.note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar, letterSpacing: 0.2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { color: C.onSurface, lineHeight: 20 },
});
