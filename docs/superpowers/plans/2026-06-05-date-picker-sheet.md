# Date Picker Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the static "Today" pill badge on the Home screen with a tappable date that opens a custom month-grid calendar sheet for date selection.

**Architecture:** A new `DatePickerSheet` component renders a month grid inside the existing `Sheet` component, with internal month-navigation state. `HomeScreen` holds `calendarOpen` state, passes the current `dateISO` as the selected date, and converts the picked ISO string to a day offset via a pure helper.

**Tech Stack:** React Native, TypeScript, existing `Sheet` + `Icon` components, `C` colour constants, `useTheme` hook.

---

## File Map

| File | Change |
|---|---|
| `src/features/home/DatePickerSheet.tsx` | **Create** — month-grid calendar sheet component |
| `src/features/home/HomeScreen.tsx` | **Modify** — remove pill badge, make date tappable, wire `DatePickerSheet` |

---

### Task 1: Create `DatePickerSheet.tsx`

**Files:**
- Create: `src/features/home/DatePickerSheet.tsx`

- [ ] **Step 1: Create the file with this exact content**

```tsx
import { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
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

export function DatePickerSheet({ open, onClose, selectedDateISO, onSelect }: DatePickerSheetProps) {
  const theme = useTheme();
  const todayISO = localDateISO(new Date());

  const [viewYear, setViewYear] = useState(parseInt(selectedDateISO.slice(0, 4), 10));
  const [viewMonth, setViewMonth] = useState(parseInt(selectedDateISO.slice(5, 7), 10) - 1);

  useEffect(() => {
    if (open) {
      setViewYear(parseInt(selectedDateISO.slice(0, 4), 10));
      setViewMonth(parseInt(selectedDateISO.slice(5, 7), 10) - 1);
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
  while (cells.length % 7 !== 0) cells.push(null);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  return (
    <Sheet open={open} onClose={onClose} maxH={420}>
      <View style={styles.monthNav}>
        <Pressable onPress={prevMonth} style={styles.navBtn}>
          <Icon name="chevL" size={20} color={C.onVar} />
        </Pressable>
        <Text style={styles.monthLabel}>{MONTH_NAMES[viewMonth]} {viewYear}</Text>
        <Pressable onPress={nextMonth} style={styles.navBtn}>
          <Icon name="chevR" size={20} color={C.onVar} />
        </Pressable>
      </View>

      <View style={styles.row}>
        {DAY_LABELS.map(d => (
          <Text key={d} style={styles.weekdayLabel}>{d}</Text>
        ))}
      </View>

      {rows.map((row, ri) => (
        <View key={ri} style={styles.row}>
          {row.map((day, ci) => {
            if (!day) return <View key={ci} style={styles.cell} />;
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isToday = iso === todayISO;
            const isSelected = iso === selectedDateISO;
            return (
              <Pressable
                key={ci}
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

      <View style={{ height: 16 }} />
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
});
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors in `DatePickerSheet.tsx`.

---

### Task 2: Update `HomeScreen.tsx`

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Add import for `DatePickerSheet` at the top of the imports block**

After the existing imports, add:
```tsx
import { DatePickerSheet } from './DatePickerSheet';
```

- [ ] **Step 2: Add `isoToLocalDay` and `daysBetween` helpers after `currentSlotTime()`**

After the `currentSlotTime` function (line 51), insert:
```tsx
function isoToLocalDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime() / 86400000;
}

function daysBetween(from: string, to: string): number {
  return Math.round(isoToLocalDay(to) - isoToLocalDay(from));
}
```

- [ ] **Step 3: Add `calendarOpen` state inside `HomeScreen`, after the existing `useState` calls**

After `const [sheet, setSheet] = useState<SheetState>(CLOSED_SHEET);`, add:
```tsx
const [calendarOpen, setCalendarOpen] = useState(false);
```

- [ ] **Step 4: Remove `dayLabel` (no longer needed)**

Delete these lines (currently around lines 97–101):
```tsx
const dayLabel =
  dayOffset === 0 ? 'Today'
  : dayOffset === -1 ? 'Yesterday'
  : dayOffset === 1 ? 'Tomorrow'
  : `${dayOffset > 0 ? '+' : ''}${dayOffset}d`;
```

- [ ] **Step 5: Replace the date nav bar content**

Replace the entire `<View style={styles.dateNav}>` block with:
```tsx
<View style={styles.dateNav}>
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
  <Pressable onPress={() => setSlotPref('home-show-empty-slots', !showEmpty)} style={styles.iconBtn}>
    <Icon
      name={showEmpty ? 'eye' : 'eyeOff'}
      size={20}
      color={showEmpty ? theme.accent : C.onVar}
    />
  </Pressable>
</View>
```

- [ ] **Step 6: Add `<DatePickerSheet>` just before the closing `</View>` of the root container**

After `</NewEntrySheet>` and before the final `</View>`:
```tsx
<DatePickerSheet
  open={calendarOpen}
  onClose={() => setCalendarOpen(false)}
  selectedDateISO={dateISO}
  onSelect={(iso) => setDayOffset(daysBetween(localDateISO(new Date()), iso))}
/>
```

- [ ] **Step 7: Update `StyleSheet` — remove `pill`/`pillTxt`, add `datePressable`**

In `const styles = StyleSheet.create({...})`:

Remove:
```tsx
pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
pillTxt: { fontSize: 12.5, fontWeight: '700' },
```

Add after `dateStr`:
```tsx
datePressable: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
```

- [ ] **Step 8: Type-check the full project**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 9: Manual smoke test**

Run the app:
```bash
pnpm run android
```

Verify:
1. Home screen shows date text in accent colour (today selected by default)
2. No "Today" / "Yesterday" pill visible
3. Tapping the date opens the calendar sheet with the current month
4. Today's date cell has an accent-coloured filled circle
5. The currently viewed date has an accent border ring
6. Tapping a past or future date closes the sheet and updates the date nav bar
7. `[‹]` / `[›]` in the sheet navigate months without changing the selected date
8. `[←]` / `[→]` chevrons still increment/decrement by one day
9. The accent colour on the date text disappears when navigating away from today, and returns when navigating back
