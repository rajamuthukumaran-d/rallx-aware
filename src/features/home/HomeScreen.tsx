import { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { EntryCard } from './EntryCard';
import { NewEntrySheet } from './NewEntrySheet';
import { SelectionBar } from './SelectionBar';
import { useEntries } from '@/hooks/use-entries';
import { usePreference } from '@/hooks/use-preference';
import { C, cardStyle, dm, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { EntryWithActivities } from '@/db/entryRepository';
import { DatePickerSheet } from './DatePickerSheet';

function localDateISO(date: Date): string {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function offsetToDateISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return localDateISO(d);
}

function generateSlots(dateISO: string): string[] {
  const slots: string[] = [];
  for (let h = 0; h < 24; h++) {
    slots.push(`${dateISO}T${String(h).padStart(2, '0')}:00:00`);
  }
  return slots;
}

function formatHour(h: number): string {
  const ampm = h < 12 ? 'AM' : 'PM';
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${display}:00 ${ampm}`;
}

function slotLabel(entryTime: string): string {
  const h = parseInt(entryTime.slice(11, 13), 10);
  return `${formatHour(h)}–${formatHour(h + 1)}`;
}

function currentSlotTime(): string {
  const d = new Date();
  return `${localDateISO(d)}T${String(d.getHours()).padStart(2, '0')}:00:00`;
}

function daysBetween(from: string, to: string): number {
  const msPerDay = 86_400_000;
  const fromMs = Date.UTC(
    +from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10)
  );
  const toMs = Date.UTC(
    +to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)
  );
  return Math.round((toMs - fromMs) / msPerDay);
}

interface SheetState {
  open: boolean;
  entryTime: string;
  label: string;
  existingEntry?: EntryWithActivities;
  entryTimes?: string[];
}

const CLOSED_SHEET: SheetState = { open: false, entryTime: '', label: '' };

export function HomeScreen() {
  const theme = useTheme();
  const m = dm(theme.density);
  const [dayOffset, setDayOffset] = useState(0);
  const { prefs: slotPrefs, set: setSlotPref } = usePreference(['home-show-empty-slots']);
  const showEmpty = Boolean(slotPrefs['home-show-empty-slots'] ?? true);
  const [sheet, setSheet] = useState<SheetState>(CLOSED_SHEET);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(new Set());
  const isSelecting = selectedSlots.size > 0;

  const dateISO = offsetToDateISO(dayOffset);
  const { entries, refresh } = useEntries(dateISO);

  const entryMap = useMemo(
    () => Object.fromEntries(entries.map((e) => [e.entryTime, e])),
    [entries]
  );

  const slots = useMemo(() => {
    const base = generateSlots(dateISO);
    const baseSet = new Set(base);
    const orphans = entries
      .map((e) => e.entryTime)
      .filter((t) => !baseSet.has(t))
      .sort();
    return [...orphans, ...base];
  }, [dateISO, entries]);
  const openSheet = (entryTime: string, existing?: EntryWithActivities) =>
    setSheet({ open: true, entryTime, label: slotLabel(entryTime), existingEntry: existing });

  const handleFab = () => {
    const slot = currentSlotTime();
    openSheet(slot, entryMap[slot]);
  };

  const displayDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  })();

  const toggleSlot = (slot: string) =>
    setSelectedSlots((prev) => {
      const next = new Set(prev);
      next.has(slot) ? next.delete(slot) : next.add(slot);
      return next;
    });

  const clearSelection = () => setSelectedSlots(new Set());

  const openBulkSheet = () => {
    const times = [...selectedSlots].sort();
    if (times.length === 0) return;
    setSheet({
      open: true,
      entryTime: times[0] ?? '',
      label: `${times.length} slot${times.length === 1 ? '' : 's'}`,
      entryTimes: times,
    });
  };

  const visibleSlots = showEmpty ? slots : slots.filter((s) => entryMap[s] !== undefined);

  return (
    <View style={styles.container}>
      <Header title="Aware" subtitle="Daily journal" />

      <View style={styles.dateNav}>
        <View style={styles.dateNavLeft}>
          <Pressable onPress={() => setDayOffset((d) => d - 1)} style={styles.iconBtn}>
            <Icon name="chevL" size={22} color={C.onVar} />
          </Pressable>
          <Pressable onPress={() => setCalendarOpen(true)} style={styles.datePressable}>
            <Icon name="cal" size={16} color={dayOffset === 0 ? theme.accent : C.onVar} />
            <Text style={[styles.dateStr, { color: dayOffset === 0 ? theme.accent : C.onSurface }]}>
              {displayDate}
            </Text>
          </Pressable>
          <Pressable onPress={() => setDayOffset((d) => d + 1)} style={styles.iconBtn}>
            <Icon name="chevR" size={22} color={C.onVar} />
          </Pressable>
        </View>
        <Pressable onPress={() => setSlotPref('home-show-empty-slots', !showEmpty)} style={styles.iconBtn}>
          <Icon
            name={showEmpty ? 'eye' : 'eyeOff'}
            size={20}
            color={showEmpty ? theme.accent : C.onVar}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}
      >
        {visibleSlots.length === 0 ? (
          <Text style={styles.placeholder}>Nothing logged yet</Text>
        ) : (
          visibleSlots.map((slot) => {
            const entry = entryMap[slot];
            if (entry) {
              return (
                <EntryCard
                  key={slot}
                  entry={entry}
                  selected={selectedSlots.has(slot)}
                  selecting={isSelecting}
                  onPress={() => (isSelecting ? toggleSlot(slot) : openSheet(slot, entry))}
                  onLongPress={() => toggleSlot(slot)}
                />
              );
            }
            return (
              <Pressable
                key={slot}
                onPress={() => (isSelecting ? toggleSlot(slot) : openSheet(slot))}
                onLongPress={() => toggleSlot(slot)}
                style={[
                  cardStyle(theme),
                  styles.emptySlot,
                  selectedSlots.has(slot) && {
                    borderColor: theme.accent,
                    borderWidth: 2,
                    borderStyle: 'solid',
                  },
                  isSelecting && !selectedSlots.has(slot) && { opacity: 0.5 },
                ]}
              >
                <View style={[styles.plusCircle, { backgroundColor: C.surfaceHi }]}>
                  {selectedSlots.has(slot) ? (
                    <Icon name="check" size={20} color={theme.accent} />
                  ) : (
                    <Icon name="plus" size={20} color={theme.accent} />
                  )}
                </View>
                <View style={{ gap: 3 }}>
                  <Text style={styles.emptyTime}>{slotLabel(slot)}</Text>
                  <Text style={styles.emptyHint}>Nothing logged yet — tap to add</Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {!isSelecting && (
        <Pressable
          onPress={handleFab}
          style={[styles.fab, { backgroundColor: theme.accent }]}
        >
          <Icon name="plus" size={28} strokeWidth={2.4} color="#fff" />
        </Pressable>
      )}
      {isSelecting && (
        <SelectionBar
          count={selectedSlots.size}
          onCancel={clearSelection}
          onLog={openBulkSheet}
        />
      )}

      <NewEntrySheet
        open={sheet.open}
        onClose={() => setSheet(CLOSED_SHEET)}
        entryTime={sheet.entryTime}
        slotLabel={sheet.label}
        existingEntry={sheet.existingEntry}
        entryTimes={sheet.entryTimes}
        onSaved={async () => {
          await refresh();
          clearSelection();
        }}
      />
      <DatePickerSheet
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        selectedDateISO={dateISO}
        onSelect={(iso) => setDayOffset(daysBetween(localDateISO(new Date()), iso))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  dateNavLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dateStr: { textAlign: 'center', fontSize: 19, fontWeight: '700', color: C.onSurface },
  datePressable: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scroll: { flex: 1 },
  emptySlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.outline,
    backgroundColor: 'transparent',
  },
  plusCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTime: { fontSize: 14, fontWeight: '700', color: C.onSurface },
  emptyHint: { fontSize: 13, color: C.onFaint },
  placeholder: { fontSize: 14, color: C.onFaint, textAlign: 'center', marginTop: 40 },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
});
