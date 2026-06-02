import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { EntryCard } from './EntryCard';
import { NewEntrySheet } from './NewEntrySheet';
import { TODAY_ENTRIES, CATEGORIES } from '@/data/mock-data';
import { C, cardStyle, dm, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function HomeScreen() {
  const theme = useTheme();
  const m = dm(theme.density);
  const [dayOffset, setDayOffset] = useState(0);
  const [entrySheet, setEntrySheet] = useState<string | null>(null);

  const label = dayOffset === 0 ? 'Today' : dayOffset === -1 ? 'Yesterday' : dayOffset === 1 ? 'Tomorrow' : `${dayOffset > 0 ? '+' : ''}${dayOffset}d`;

  return (
    <View style={styles.container}>
      <Header title="Aware" subtitle="Daily journal" />

      <View style={styles.dateNav}>
        <Pressable onPress={() => setDayOffset((d) => d - 1)} style={styles.iconBtn}>
          <Icon name="chevL" size={22} color={C.onVar} />
        </Pressable>
        <Text style={styles.dateStr}>Mon, Jun 2</Text>
        <Pressable onPress={() => setDayOffset(0)}
          style={[styles.pill, { backgroundColor: dayOffset === 0 ? theme.accent : C.surfaceHi }]}>
          <Text style={[styles.pillTxt, { color: dayOffset === 0 ? '#fff' : C.onVar }]}>{label}</Text>
        </Pressable>
        <Pressable onPress={() => setDayOffset((d) => d + 1)} style={styles.iconBtn}>
          <Icon name="chevR" size={22} color={C.onVar} />
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}>
        {TODAY_ENTRIES.map((e, i) => <EntryCard key={i} e={e} />)}

        <Pressable onPress={() => setEntrySheet('3:00–4:00 PM')}
          style={[cardStyle(theme), styles.emptySlot]}>
          <View style={[styles.plusCircle, { backgroundColor: C.surfaceHi }]}>
            <Icon name="plus" size={20} color={theme.accent} />
          </View>
          <View style={{ gap: 3 }}>
            <Text style={styles.emptyTime}>3:00–4:00 PM</Text>
            <Text style={styles.emptyHint}>Nothing logged yet — tap to add</Text>
          </View>
        </Pressable>
      </ScrollView>

      <Pressable onPress={() => setEntrySheet('3:00–4:00 PM')}
        style={[styles.fab, { backgroundColor: theme.accent }]}>
        <Icon name="plus" size={28} strokeWidth={2.4} color="#fff" />
      </Pressable>

      <NewEntrySheet
        open={!!entrySheet}
        onClose={() => setEntrySheet(null)}
        slot={entrySheet ?? ''}
        cats={CATEGORIES}
        defaultCat="deep"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  dateNav: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 14 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dateStr: { flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '700', color: C.onSurface },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  pillTxt: { fontSize: 12.5, fontWeight: '700' },
  scroll: { flex: 1 },
  emptySlot: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.outline, backgroundColor: 'transparent' },
  plusCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  emptyTime: { fontSize: 14, fontWeight: '700', color: C.onSurface },
  emptyHint: { fontSize: 13, color: C.onFaint },
  fab: { position: 'absolute', right: 18, bottom: 18, width: 60, height: 60,
    borderRadius: 20, alignItems: 'center', justifyContent: 'center', elevation: 8 },
});
