import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { EntryCard } from '@/components/EntryCard';
import { NewEntrySheet } from './NewEntrySheet';
import { SelectionBar } from './SelectionBar';
import { FilterPanel } from './FilterPanel';
import { useEntries } from '@/hooks/use-entries';
import { usePreference } from '@/hooks/use-preference';
import { cardStyle, dm, BottomTabInset , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import type { EntryWithActivities } from '@/db/entryRepository';
import { getByEntryTime } from '@/db/entryRepository';
import { DatePickerSheet } from './DatePickerSheet';
import { localDateISO, slotLabel } from '@/utils/slotUtils';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useNotification } from '@/notifications/NotificationContext';

function offsetToDateISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return localDateISO(d);
}

function generateSlots(dateISO: string): string[] {
  const todayISO = localDateISO(new Date());
  if (dateISO > todayISO) return [];
  const slots: string[] = [];
  for (let h = 0; h < 24; h++) {
    slots.push(`${dateISO}T${String(h).padStart(2, '0')}:00:00`);
  }
  return slots;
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
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const m = dm(theme.density);
  const [dayOffset, setDayOffset] = useState(0);
  const { prefs: slotPrefs, set: setSlotPref } = usePreference([
    'home-show-empty-slots',
    'home-filter-start-hour',
    'home-filter-end-hour',
  ]);
  const showEmpty = Boolean(slotPrefs['home-show-empty-slots'] ?? true);
  const startHour = Number(slotPrefs['home-filter-start-hour'] ?? 0);
  const endHour = Number(slotPrefs['home-filter-end-hour'] ?? 23);
  const [filterOpen, setFilterOpen] = useState(false);
  const isFilterActive = startHour !== 0 || endHour !== 23 || !showEmpty;
  const [sheet, setSheet] = useState<SheetState>(CLOSED_SHEET);
  const { entryTime: widgetEntryTime } = useLocalSearchParams<{ entryTime?: string }>();
  const handledWidgetParam = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!widgetEntryTime || widgetEntryTime === handledWidgetParam.current) return;
    getByEntryTime(widgetEntryTime).then((existing) => {
      handledWidgetParam.current = widgetEntryTime;
      setSheet({
        open: true,
        entryTime: widgetEntryTime,
        label: slotLabel(widgetEntryTime),
        existingEntry: existing,
      });
    }).catch(() => {});
  }, [widgetEntryTime]);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const slotLayouts = useRef<Record<string, { y: number; height: number }>>({});
  const [scrollViewHeight, setScrollViewHeight] = useState(0);
  const isInitialMount = useRef(true);
  const hasScrolledToday = useRef(false);
  const [layoutsVersion, setLayoutsVersion] = useState(0);
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(new Set());
  const isSelecting = selectedSlots.size > 0;

  const dateISO = offsetToDateISO(dayOffset);
  const todaySlot = currentSlotTime();
  const { entries, refresh } = useEntries(dateISO);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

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

  const { pendingEntryTime, setPendingEntryTime } = useNotification();
  const [pendingSheetTime, setPendingSheetTime] = useState<string | null>(null);

  // Step 1: navigate to the notification's day and remember which slot to open.
  useEffect(() => {
    if (!pendingEntryTime) return;
    const notifDate = pendingEntryTime.slice(0, 10);
    const todayISO = localDateISO(new Date());
    const offset = daysBetween(todayISO, notifDate);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDayOffset(offset);
    setPendingSheetTime(pendingEntryTime);
    setPendingEntryTime(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingEntryTime]);

  // Step 2: once dateISO and entryMap reflect the target day, open the sheet with the
  // correct existingEntry. Separating this from Step 1 avoids a stale-entryMap lookup
  // when the user was browsing a different day when the notification tap arrived.
  useEffect(() => {
    if (!pendingSheetTime) return;
    if (dateISO !== pendingSheetTime.slice(0, 10)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    openSheet(pendingSheetTime, entryMap[pendingSheetTime]);
    setPendingSheetTime(null);
  }, [pendingSheetTime, dateISO, entryMap]);

  useEffect(() => {
    if (dayOffset !== 0) {
      slotLayouts.current = {};
    }
    hasScrolledToday.current = false;
  }, [dayOffset]);

  // requestAnimationFrame defers until after onLayout callbacks have fired on the native side.
  useEffect(() => {
    if (dayOffset !== 0) return;
    if (hasScrolledToday.current) return;
    const frame = requestAnimationFrame(() => {
      const layout = slotLayouts.current[todaySlot];
      if (!layout || scrollViewHeight === 0) return;
      const targetY = layout.y - scrollViewHeight / 2 + layout.height / 2;
      const animated = !isInitialMount.current;
      isInitialMount.current = false;
      scrollViewRef.current?.scrollTo({ y: Math.max(0, targetY), animated });
      hasScrolledToday.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [dayOffset, scrollViewHeight, layoutsVersion, todaySlot]);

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
      if (next.has(slot)) { next.delete(slot); } else { next.add(slot); }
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

  const visibleSlots = useMemo(() => {
    let filtered = slots.filter((s) => {
      const h = parseInt(s.slice(11, 13), 10);
      if (isNaN(h)) return true;
      return h >= startHour && h <= endHour;
    });
    if (!showEmpty) {
      filtered = filtered.filter((s) => entryMap[s] !== undefined);
    }
    return filtered;
  }, [slots, entryMap, startHour, endHour, showEmpty]);

  const slotOnLayouts = useMemo(() => {
    const map: Record<string, (e: { nativeEvent: { layout: { y: number; height: number } } }) => void> = {};
    for (const slot of visibleSlots) {
      map[slot] = (e) => {
        slotLayouts.current[slot] = { y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height };
        if (dayOffset === 0 && slot === todaySlot) setLayoutsVersion((v) => v + 1);
      };
    }
    return map;
  }, [visibleSlots, dayOffset, todaySlot]);

  return (
    <View style={styles.container}>
      <Header title="Aware" subtitle="Daily journal" />
      <View style={styles.dateNav}>
        <View style={styles.dateNavLeft}>
          <Pressable onPress={() => setDayOffset((d) => d - 1)} style={styles.iconBtn}>
            <Icon name="chevL" size={22} color={theme.colors.onVar} />
          </Pressable>
          <Pressable onPress={() => setCalendarOpen(true)} style={styles.datePressable}>
            <Icon name="cal" size={16} color={dayOffset === 0 ? theme.accent : theme.colors.onVar} />
            <Text style={[styles.dateStr, { color: dayOffset === 0 ? theme.accent : theme.colors.onSurface }]}>
              {displayDate}
            </Text>
          </Pressable>
          <Pressable onPress={() => setDayOffset((d) => d + 1)} style={styles.iconBtn}>
            <Icon name="chevR" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>
        <Pressable onPress={() => setFilterOpen((o) => !o)} style={styles.iconBtn}>
          <Icon
            name="filter"
            size={20}
            color={isFilterActive ? theme.accent : theme.colors.onVar}
          />
        </Pressable>
      </View>

      <FilterPanel
        open={filterOpen}
        startHour={startHour}
        endHour={endHour}
        showEmpty={showEmpty}
        onHourRangeChange={(start, end) => {
          setSlotPref('home-filter-start-hour', start);
          setSlotPref('home-filter-end-hour', end);
        }}
        onShowEmptyChange={(v) => setSlotPref('home-show-empty-slots', v)}
      />

      <ScrollView
        ref={scrollViewRef}
        style={styles.scroll}
        contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}
        onLayout={(e) => setScrollViewHeight(e.nativeEvent.layout.height)}
      >
        {visibleSlots.length === 0 ? (
          <Text style={styles.placeholder}>
            {dayOffset > 0
            ? 'Nothing to log yet — come back later'
            : entries.length > 0
              ? 'No slots match the current filter'
              : 'Nothing logged yet'}
          </Text>
        ) : (
          visibleSlots.map((slot) => {
            const entry = entryMap[slot];
            if (entry) {
              return (
                <View
                  key={slot}
                  onLayout={slotOnLayouts[slot]}
                >
                  <EntryCard
                    entry={entry}
                    selected={selectedSlots.has(slot)}
                    selecting={isSelecting}
                    onPress={() => (isSelecting ? toggleSlot(slot) : openSheet(slot, entry))}
                    onLongPress={() => toggleSlot(slot)}
                  />
                </View>
              );
            }
            return (
              <View
                key={slot}
                onLayout={slotOnLayouts[slot]}
              >
                <Pressable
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
                  <View style={[styles.plusCircle, { backgroundColor: theme.colors.surfaceHi }]}>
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
              </View>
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

const createStyles = (C: ThemeColors) => StyleSheet.create({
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
