import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { RatingDots } from '@/components/RatingDots';
import { RatioBar } from '@/components/RatioBar';
import { useCategories } from '@/db/CategoryContext';
import { type Category } from '@/db/schema';
import { type EntryWithActivities } from '@/db/entryRepository';
import { cardStyle , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

interface Props { open: boolean; onClose: () => void; day: number | null; month: number; year: number; avg: number | null; entries: EntryWithActivities[]; }

export function DayDetailSheet({ open, onClose, day, month, year, avg, entries }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT: Record<string, Category> = Object.fromEntries(cats.map(c => [String(c.id), c]));
  if (day === null) return null;
  const productive = (avg ?? 0) > 3;

  return (
    <Sheet open={open} onClose={onClose} maxH={540}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.dateLabel}>{new Date(year, month - 1, day || 1).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</Text>
            <Text style={styles.count}>{entries.length} entries logged</Text>
          </View>
          <View style={[styles.avgBadge, { backgroundColor: productive ? theme.colors.greenDim : theme.colors.redDim }]}>
            <View style={[styles.dot, { backgroundColor: productive ? theme.colors.green : theme.colors.red }]} />
            <Text style={[styles.avgTxt, { color: productive ? theme.colors.green : theme.colors.red }]}>
              Avg {avg?.toFixed(1) ?? '—'}
            </Text>
          </View>
        </View>
        <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
          {entries.map((e, i) => {
            const timeStr = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(e.entryTime));
            const actsForBar = e.activities.map(a => ({ cat: String(a.categoryId), ratio: a.ratio }));
            return (
              <View key={i} style={[cardStyle(theme), { padding: 14, gap: 9 }]}>
                <View style={styles.entryRow}>
                  <Text style={styles.slot}>{timeStr}</Text>
                  <RatingDots value={e.rating} accent={theme.accent} size={7} />
                </View>
                <View style={styles.chips}>
                  {e.activities.map((a, j) => {
                    const c = CAT[String(a.categoryId)];
                    return c ? <CategoryChip key={j} catObj={c} size="sm" /> : null;
                  })}
                </View>
                {actsForBar.length > 1 && <RatioBar acts={actsForBar} cats={CAT} height={18} />}
                {!!e.note && <Text style={styles.note}>{e.note}</Text>}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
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
