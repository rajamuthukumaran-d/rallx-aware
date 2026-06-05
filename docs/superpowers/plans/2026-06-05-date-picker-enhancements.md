# Date Picker Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the calendar date picker with a fixed sheet height, inline month/year picker lists, a Today button, and a left-aligned date nav group on the home screen.

**Architecture:** All four changes are confined to two files. `DatePickerSheet.tsx` receives the bulk of the changes (fixed 42-cell grid, Today button, month/year inline picker lists). `HomeScreen.tsx` only changes the date nav bar layout. Tasks 1 and 2 both modify `DatePickerSheet.tsx` sequentially; Task 2 provides a complete file rewrite that includes Task 1's changes.

**Tech Stack:** React Native (`FlatList`, `ScrollView`, `Pressable`), TypeScript, existing `Sheet` / `Icon` / `C` / `useTheme`.

---

## File Map

| File | Change |
|---|---|
| `src/features/home/DatePickerSheet.tsx` | Fixed 6-row grid, Today button, inline month/year picker lists |
| `src/features/home/HomeScreen.tsx` | Date nav layout — chevrons + date grouped left, eye toggle right |

---

### Task 1: DatePickerSheet — Fixed height + Today button

**Files:**
- Modify: `src/features/home/DatePickerSheet.tsx`

- [ ] **Step 1: Fix cell padding to always produce 42 cells (6 rows)**

Find this line (around line 71):
```ts
while (cells.length % 7 !== 0) cells.push(null);
```

Replace with:
```ts
while (cells.length < 42) cells.push(null);
```

- [ ] **Step 2: Bump `maxH` from 420 to 520**

Find:
```tsx
<Sheet open={open} onClose={onClose} maxH={420}>
```

Replace with:
```tsx
<Sheet open={open} onClose={onClose} maxH={520}>
```

- [ ] **Step 3: Remove old spacer and add Today button**

Find and remove:
```tsx
<View style={{ height: 16 }} />
```

Replace with:
```tsx
<Pressable
  style={[styles.todayBtn, { backgroundColor: theme.accent }]}
  onPress={() => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelect(todayISO);
    onClose();
  }}
>
  <Text style={styles.todayBtnTxt}>Today</Text>
</Pressable>
```

- [ ] **Step 4: Add `todayBtn` and `todayBtnTxt` to `StyleSheet.create`**

At the end of the `styles` object (before the closing `}`), add:
```ts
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
```

- [ ] **Step 5: Type-check**

```bash
cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && npx tsc --noEmit
```

Expected: zero new errors. The pre-existing `src/app/_layout.tsx` error about `@react-navigation/bottom-tabs` is acceptable.

---

### Task 2: DatePickerSheet — Inline month/year picker lists

**Files:**
- Modify: `src/features/home/DatePickerSheet.tsx`

This task rewrites the entire file. The file already has Task 1's changes (42-cell padding, `maxH={520}`, Today button). Write the complete file below — it includes all prior changes plus the new picker logic.

- [ ] **Step 1: Overwrite `src/features/home/DatePickerSheet.tsx` with the complete file**

```tsx
import { useState, useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, FlatList } from 'react-native';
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
const TODAY_YEAR = new Date().getFullYear();
const TODAY_MONTH = new Date().getMonth();
const YEARS = Array.from({ length: TODAY_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i);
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
  const todayISO = useMemo(() => localDateISO(new Date()), []);

  const [viewYear, setViewYear] = useState(parseInt(selectedDateISO.slice(0, 4), 10));
  const [viewMonth, setViewMonth] = useState(parseInt(selectedDateISO.slice(5, 7), 10) - 1);
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);

  const atFutureLimit = viewYear > TODAY_YEAR ||
    (viewYear === TODAY_YEAR && viewMonth >= TODAY_MONTH);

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
      {/* Header: chevrons hidden while picker active, month + year are separate tappable labels */}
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

      {/* Calendar grid — only rendered when no picker is active */}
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
            const isDisabled = viewYear === TODAY_YEAR && idx > TODAY_MONTH;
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

      {/* Year picker list */}
      {pickerMode === 'year' && (
        <FlatList
          data={YEARS}
          keyExtractor={(item) => String(item)}
          style={styles.pickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          initialScrollIndex={Math.max(0, YEARS.indexOf(viewYear))}
          getItemLayout={(_, index) => ({
            length: PICKER_ROW_HEIGHT,
            offset: PICKER_ROW_HEIGHT * index,
            index,
          })}
          renderItem={({ item }) => {
            const isSelected = item === viewYear;
            return (
              <Pressable
                style={[styles.pickerRow, isSelected && { backgroundColor: theme.accent }]}
                onPress={() => { setViewYear(item); setPickerMode(null); }}
              >
                <Text style={[styles.pickerRowText, isSelected && styles.pickerRowTextSelected]}>
                  {item}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

      {/* Today button */}
      <Pressable
        style={[styles.todayBtn, { backgroundColor: theme.accent }]}
        onPress={() => {
          setViewYear(TODAY_YEAR);
          setViewMonth(TODAY_MONTH);
          setPickerMode(null);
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
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && npx tsc --noEmit
```

Expected: zero new errors.

---

### Task 3: HomeScreen — Nav bar layout

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

The current `dateNav` has all items in a single flat row: `[←] [📅 date] [→] [eye]`. The goal is to group the first three into a left-aligned cluster and push the eye toggle to the far right.

- [ ] **Step 1: Wrap the three nav items in an inner `View`**

Find the `<View style={styles.dateNav}>` block (lines ~122–142). Replace it with:

```tsx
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
```

- [ ] **Step 2: Update `dateNav` style and add `dateNavLeft`**

In `StyleSheet.create`, find:
```ts
dateNav: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  paddingHorizontal: 18,
  paddingBottom: 14,
},
```

Replace with:
```ts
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
```

- [ ] **Step 3: Update `datePressable` — drop `flex: 1`**

Find:
```ts
datePressable: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
```

Wait — `flex: 1` was already removed from `datePressable` in a previous session. Verify the current line reads:
```ts
datePressable: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
```

If it still has `flex: 1`, remove it. Also remove `justifyContent: 'center'` since the group is now left-aligned (content centers naturally within the group):
```ts
datePressable: { flexDirection: 'row', alignItems: 'center', gap: 6 },
```

- [ ] **Step 4: Type-check**

```bash
cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && npx tsc --noEmit
```

Expected: zero new errors.
