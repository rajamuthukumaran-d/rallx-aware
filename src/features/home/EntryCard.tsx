import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { C, cardStyle, dm } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CategoryChip } from '@/components/CategoryChip';
import { ProdDots } from '@/components/ProdDots';
import { RatioBar } from '@/components/RatioBar';
import type { EntryWithActivities } from '@/db/entryRepository';

function formatHour(h: number): string {
  const ampm = h < 12 ? 'AM' : 'PM';
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${display}:00 ${ampm}`;
}

function slotLabel(entryTime: string): string {
  const h = parseInt(entryTime.slice(11, 13), 10);
  return `${formatHour(h)}–${formatHour(h + 1)}`;
}

interface Props {
  entry: EntryWithActivities;
  onPress?: () => void;
}

export function EntryCard({ entry, onPress }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const m = dm(theme.density);
  const CAT = getCatMap(cats);
  const multi = entry.activities.length > 1;
  const acts = entry.activities.map((a) => ({ cat: String(a.categoryId), ratio: a.ratio }));

  return (
    <Pressable style={[cardStyle(theme), { padding: m.pad, gap: 10 }]} onPress={onPress}>
      <View style={styles.row}>
        <Text style={styles.slot}>{slotLabel(entry.entryTime)}</Text>
        <ProdDots value={entry.productivity} accent={theme.accent} />
      </View>
      <View style={styles.chips}>
        {acts.map((a, i) => {
          const c = CAT[a.cat];
          return c ? <CategoryChip key={i} catObj={c} size="sm" /> : null;
        })}
      </View>
      {multi && <RatioBar acts={acts} cats={CAT} height={20} />}
      {!!entry.note && (
        <Text style={[styles.note, { fontSize: m.noteFontSize }]}>{entry.note}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar, letterSpacing: 0.2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { color: C.onSurface, lineHeight: 20 },
});
