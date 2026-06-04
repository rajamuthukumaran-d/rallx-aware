import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { ProdDots } from '@/components/ProdDots';
import { RatioBar } from '@/components/RatioBar';
import { DAY_ENTRIES, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props { open: boolean; onClose: () => void; day: number | null; avg: number | null; }

export function DayDetailSheet({ open, onClose, day, avg }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  if (day === null) return null;
  const productive = (avg ?? 0) > 3;

  return (
    <Sheet open={open} onClose={onClose} maxH={540}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.dateLabel}>June {day}, 2026</Text>
            <Text style={styles.count}>{DAY_ENTRIES.length} entries logged</Text>
          </View>
          <View style={[styles.avgBadge, { backgroundColor: productive ? C.greenDim : C.redDim }]}>
            <View style={[styles.dot, { backgroundColor: productive ? C.green : C.red }]} />
            <Text style={[styles.avgTxt, { color: productive ? C.green : C.red }]}>
              Avg {avg?.toFixed(1) ?? '—'}
            </Text>
          </View>
        </View>
        <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
          {DAY_ENTRIES.map((e, i) => (
            <View key={i} style={[cardStyle(theme), { padding: 14, gap: 9 }]}>
              <View style={styles.entryRow}>
                <Text style={styles.slot}>{e.slot}</Text>
                <ProdDots value={e.prod} accent={theme.accent} size={7} />
              </View>
              <View style={styles.chips}>
                {e.acts.map((a, j) => {
                  const c = CAT[a.cat];
                  return c ? <CategoryChip key={j} catObj={c} size="sm" /> : null;
                })}
              </View>
              {e.acts.length > 1 && <RatioBar acts={e.acts} height={18} />}
              <Text style={styles.note}>{e.note}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  dateLabel: { fontSize: 11.5, fontWeight: '700', color: C.onFaint, textTransform: 'uppercase', letterSpacing: 0.5 },
  count: { fontSize: 21, fontWeight: '800', color: C.onSurface, marginTop: 2 },
  avgBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  dot: { width: 7, height: 7, borderRadius: 999 },
  avgTxt: { fontSize: 13, fontWeight: '700' },
  entryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { fontSize: 13, color: C.onSurface, lineHeight: 18.5 },
});
