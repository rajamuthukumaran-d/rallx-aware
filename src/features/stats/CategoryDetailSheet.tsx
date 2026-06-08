import { ThemeColors } from "@/constants/theme";
import React from 'react';
import {
  View, Text, ScrollView, ActivityIndicator, StyleSheet,
} from 'react-native';
import { Sheet } from '@/components/Sheet';
import { EntryCard } from '@/components/EntryCard';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { useCategoryEntries } from '@/hooks/use-category-entries';
import type { Category } from '@/db/schema';

interface Props {
  open: boolean;
  onClose: () => void;
  catId: string | null;
  range: 'today' | 'week' | 'month';
  CAT: Record<string, Category>;
}

export function CategoryDetailSheet({ open, onClose, catId, range, CAT }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { groups, loading } = useCategoryEntries(catId, range);

  if (!catId) return null;

  const cat = CAT[catId];
  const totalEntries = groups.reduce((sum, g) => sum + g.entries.length, 0);
  const rangeLabel = range === 'today' ? 'Today' : range === 'week' ? 'This Week' : 'This Month';

  return (
    <Sheet open={open} onClose={onClose} maxH={640}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {cat && <View style={[styles.catDot, { backgroundColor: cat.color }]} />}
            <Text style={styles.catName} numberOfLines={1}>{cat?.name ?? 'Category'}</Text>
          </View>
          <Text style={styles.meta}>
            {loading ? '…' : `${totalEntries} entr${totalEntries === 1 ? 'y' : 'ies'}`} · {rangeLabel}
          </Text>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.emptyIcon}>{cat?.icon ?? '📭'}</Text>
            <Text style={styles.emptyText}>No entries for this period</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          >
            {groups.map((group) => (
              <View key={group.date}>
                {range !== 'today' && (
                  <Text style={styles.dateHeader}>{group.label}</Text>
                )}
                <View style={styles.dayEntries}>
                  {group.entries.map((entry) => (
                    <EntryCard key={entry.id} entry={entry} />
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { paddingHorizontal: 20, paddingBottom: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  catDot: { width: 10, height: 10, borderRadius: 3, flexShrink: 0 },
  catName: { fontSize: 18, fontWeight: '700', color: C.onSurface, flexShrink: 1 },
  meta: { fontSize: 12, color: C.onVar, fontWeight: '600', marginLeft: 8 },
  center: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyIcon: { fontSize: 28 },
  emptyText: { fontSize: 14, color: C.onVar, fontWeight: '600' },
  listContent: { gap: 16, paddingTop: 16 },
  dateHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: C.onFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  dayEntries: { gap: 8 },
});
