import { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { C } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const START_YEAR = 2020;
const PICKER_ROW_HEIGHT = 48;

function localDateISO(date: Date): string {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function firstWeekdayOf(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

type PickerMode = null | 'month' | 'year';

export function DatePickerSheet({ open, onClose, selectedDateISO, onSelect }: DatePickerSheetProps) {
  const theme = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const todayISO = useMemo(() => localDateISO(new Date()), [open]);
  const todayYear = useMemo(() => new Date().getFullYear(), []);
  const todayMonth = useMemo(() => new Date().getMonth(), []);
  const YEARS = useMemo(
    () => Array.from({ length: todayYear - START_YEAR + 1 }, (_, i) => START_YEAR + i),
    [todayYear],
  );

  const [viewYear, setViewYear] = useState(parseInt(selectedDateISO.slice(0, 4), 10));
  const [viewMonth, setViewMonth] = useState(parseInt(selectedDateISO.slice(5, 7), 10) - 1);
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const yearScrollRef = useRef<ScrollView>(null);

  const atFutureLimit = viewYear > todayYear ||
    (viewYear === todayYear && viewMonth >= todayMonth);

  useEffect(() => {
    if (open) {
      setViewYear(parseInt(selectedDateISO.slice(0, 4), 10));
      setViewMonth(parseInt(selectedDateISO.slice(5, 7), 10) - 1);
      setPickerMode(null);
    }
  }, [open, selectedDateISO]);

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  }

  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  }

  const totalDays = daysInMonth(viewYear, viewMonth);
  const startOffset = firstWeekdayOf(viewYear, viewMonth);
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
            <Icon name="chevL" size={20} color={C.onVar} />
          </Pressable>
        ) : (
          <View style={styles.navBtn} />
        )}

        <View style={styles.monthYearGroup}>
          <Pressable
            onPress={() => setPickerMode(m => m === 'month' ? null : 'month')}
            style={styles.pickerLabelBtn}
          >
            <Text style={[styles.monthLabel, pickerMode === 'month' && { color: theme.accent }]}>
              {MONTH_NAMES[viewMonth]}
            </Text>
            <Icon name="chevD" size={14} color={pickerMode === 'month' ? theme.accent : C.onVar} />
          </Pressable>
          <Pressable
            onPress={() => setPickerMode(m => m === 'year' ? null : 'year')}
            style={styles.pickerLabelBtn}
          >
            <Text style={[styles.monthLabel, pickerMode === 'year' && { color: theme.accent }]}>
              {viewYear}
            </Text>
            <Icon name="chevD" size={14} color={pickerMode === 'year' ? theme.accent : C.onVar} />
          </Pressable>
        </View>

        {pickerMode === null ? (
          <Pressable
            onPress={nextMonth}
            style={styles.navBtn}
            disabled={atFutureLimit}
            accessibilityLabel="Next month"
          >
            <Icon name="chevR" size={20} color={atFutureLimit ? C.onFaint : C.onVar} />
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
                onPress={() => { setViewMonth(idx); setPickerMode(null); }}
              >
                <Text style={[
                  styles.pickerRowText,
                  isSelected && styles.pickerRowTextSelected,
                  isDisabled && { color: C.onFaint },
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
                onPress={() => { setViewYear(year); setPickerMode(null); }}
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
          setPickerMode(null);
          setViewYear(todayYear);
          setViewMonth(todayMonth);
          onSelect(todayISO);
          onClose();
        }}
      >
        <Text style={styles.todayBtnTxt}>Today</Text>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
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
