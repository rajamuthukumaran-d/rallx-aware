import { useState, useMemo, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { localDateISO } from '@/utils/slotUtils';
import { usePreference } from '@/hooks/use-preference';
import { type WeekStart } from '@/features/settings/WeekStartSheet';

interface DatePickerSheetProps {
  open: boolean;
  onClose: () => void;
  selectedDateISO: string;
  onSelect: (dateISO: string) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const START_YEAR = 2020;
const PICKER_ROW_HEIGHT = 48;

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function firstWeekdayOf(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

type PickerMode = null | 'month' | 'year';
type ViewState = { year: number; month: number; pickerMode: PickerMode };

function parseView(dateISO: string): ViewState {
  return {
    year: parseInt(dateISO.slice(0, 4), 10),
    month: parseInt(dateISO.slice(5, 7), 10) - 1,
    pickerMode: null,
  };
}

export function DatePickerSheet({ open, onClose, selectedDateISO, onSelect }: DatePickerSheetProps) {
  const styles = useStyles(createStyles);
  const theme = useTheme();

  const { prefs } = usePreference(['theme_weekStart']);
  const weekStartsOn = (prefs['theme_weekStart'] as WeekStart) || 'Monday';

  const DAY_LABELS = weekStartsOn === 'Monday'
    ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
    : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const todayISO = useMemo(() => localDateISO(new Date()), [open]);
  const todayYear = useMemo(() => new Date().getFullYear(), []);
  const todayMonth = useMemo(() => new Date().getMonth(), []);
  const YEARS = useMemo(
    () => Array.from({ length: todayYear - START_YEAR + 1 }, (_, i) => START_YEAR + i),
    [todayYear],
  );

  const [view, setView] = useState<ViewState>(() => parseView(selectedDateISO));
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setView(parseView(selectedDateISO));
  }
  const { year: viewYear, month: viewMonth, pickerMode } = view;
  const yearScrollRef = useRef<ScrollView>(null);

  const atFutureLimit = viewYear > todayYear ||
    (viewYear === todayYear && viewMonth >= todayMonth);

  function prevMonth() {
    setView(v => v.month === 0
      ? { ...v, year: v.year - 1, month: 11 }
      : { ...v, month: v.month - 1 });
  }

  function nextMonth() {
    setView(v => v.month === 11
      ? { ...v, year: v.year + 1, month: 0 }
      : { ...v, month: v.month + 1 });
  }

  const totalDays = daysInMonth(viewYear, viewMonth);
  const startOffsetRaw = firstWeekdayOf(viewYear, viewMonth);
  const startOffset = weekStartsOn === 'Monday' ? (startOffsetRaw + 6) % 7 : startOffsetRaw;
  const cells: (number | null)[] = [
    ...Array(startOffset).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  while (cells.length < 42) cells.push(null);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  return (
    <Sheet open={open} onClose={onClose} maxH={520}>
      {/* Header: chevrons hidden while picker active; month + year are separate tappable labels */}
      <View style={styles.monthNav}>
        {pickerMode === null ? (
          <Pressable onPress={prevMonth} style={styles.navBtn}>
            <Icon name="chevL" size={20} color={theme.colors.onVar} />
          </Pressable>
        ) : (
          <View style={styles.navBtn} />
        )}

        <View style={styles.monthYearGroup}>
          <Pressable
            onPress={() => setView(v => ({ ...v, pickerMode: v.pickerMode === 'month' ? null : 'month' }))}
            style={styles.pickerLabelBtn}
          >
            <Text style={[styles.monthLabel, pickerMode === 'month' && { color: theme.accent }]}>
              {MONTH_NAMES[viewMonth]}
            </Text>
            <Icon name="chevD" size={14} color={pickerMode === 'month' ? theme.accent : theme.colors.onVar} />
          </Pressable>
          <Pressable
            onPress={() => setView(v => ({ ...v, pickerMode: v.pickerMode === 'year' ? null : 'year' }))}
            style={styles.pickerLabelBtn}
          >
            <Text style={[styles.monthLabel, pickerMode === 'year' && { color: theme.accent }]}>
              {viewYear}
            </Text>
            <Icon name="chevD" size={14} color={pickerMode === 'year' ? theme.accent : theme.colors.onVar} />
          </Pressable>
        </View>

        {pickerMode === null ? (
          <Pressable
            onPress={nextMonth}
            style={styles.navBtn}
            disabled={atFutureLimit}
            accessibilityLabel="Next month"
          >
            <Icon name="chevR" size={20} color={atFutureLimit ? theme.colors.onFaint : theme.colors.onVar} />
          </Pressable>
        ) : (
          <View style={styles.navBtn} />
        )}
      </View>
      {/* Calendar grid — only shown when no picker is active */}
      {pickerMode === null && (
        <>
          <View style={styles.row}>
            {DAY_LABELS.map(d => (
              <Text key={d} style={styles.weekdayLabel}>{d}</Text>
            ))}
          </View>
          {rows.map((row, ri) => (
            <View key={ri} style={styles.row}>
              {row.map((day, ci) => {
                if (!day) return <View key={ci} style={styles.cell} />;
                const iso = localDateISO(new Date(viewYear, viewMonth, day));
                const isToday = iso === todayISO;
                const isSelected = iso === selectedDateISO;
                return (
                  <Pressable
                    key={iso}
                    style={styles.cell}
                    onPress={() => { onSelect(iso); onClose(); }}
                  >
                    <View style={[
                      styles.cellInner,
                      isToday && { backgroundColor: theme.accent },
                      isSelected && !isToday && { borderColor: theme.accent, borderWidth: 1.5 },
                    ]}>
                      <Text style={[
                        styles.dayNum,
                        isToday && styles.dayNumOnAccent,
                        !isToday && isSelected && { color: theme.accent },
                      ]}>
                        {day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </>
      )}
      {/* Month picker list */}
      {pickerMode === 'month' && (
        <ScrollView
          style={styles.pickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          {MONTH_NAMES.map((name, idx) => {
            const isDisabled = viewYear === todayYear && idx > todayMonth;
            const isSelected = idx === viewMonth;
            return (
              <Pressable
                key={name}
                style={[styles.pickerRow, isSelected && { backgroundColor: theme.accent }]}
                disabled={isDisabled}
                onPress={() => setView(v => ({ ...v, month: idx, pickerMode: null }))}
              >
                <Text style={[
                  styles.pickerRowText,
                  isSelected && styles.pickerRowTextSelected,
                  isDisabled && { color: theme.colors.onFaint },
                ]}>
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {/* Year picker — ScrollView avoids VirtualizedList-in-ScrollView warning */}
      {pickerMode === 'year' && (
        <ScrollView
          ref={yearScrollRef}
          style={styles.pickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          onContentSizeChange={() => {
            const idx = YEARS.indexOf(viewYear);
            if (idx >= 0) {
              yearScrollRef.current?.scrollTo({ y: idx * PICKER_ROW_HEIGHT, animated: false });
            }
          }}
        >
          {YEARS.map((year) => {
            const isSelected = year === viewYear;
            return (
              <Pressable
                key={String(year)}
                style={[styles.pickerRow, isSelected && { backgroundColor: theme.accent }]}
                onPress={() => setView(v => ({ ...v, year, pickerMode: null }))}
              >
                <Text style={[styles.pickerRowText, isSelected && styles.pickerRowTextSelected]}>
                  {year}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {/* Today button */}
      <Pressable
        style={[styles.todayBtn, { backgroundColor: theme.accent }]}
        onPress={() => {
          setView({ year: todayYear, month: todayMonth, pickerMode: null });
          onSelect(todayISO);
          onClose();
        }}
      >
        <Text style={styles.todayBtnTxt}>Today</Text>
      </Pressable>
    </Sheet>
  );
}

const createStyles = (C: any) => StyleSheet.create({
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  navBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  monthYearGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pickerLabelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  monthLabel: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  row: { flexDirection: 'row', paddingHorizontal: 8 },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: C.onVar,
    paddingVertical: 6,
  },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
  cellInner: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: { fontSize: 14, fontWeight: '500', color: C.onSurface },
  dayNumOnAccent: { color: '#fff', fontWeight: '700' },
  pickerList: { height: 264 },
  pickerRow: {
    height: PICKER_ROW_HEIGHT,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 12,
    marginHorizontal: 8,
    marginVertical: 2,
  },
  pickerRowText: { fontSize: 15, fontWeight: '500', color: C.onSurface },
  pickerRowTextSelected: { color: '#fff', fontWeight: '700' },
  todayBtn: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 16,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtnTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
