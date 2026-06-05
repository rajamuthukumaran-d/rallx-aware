# Date Picker Sheet — Design Spec

**Date:** 2026-06-05
**Feature:** Tappable date header with custom calendar sheet on Home screen

---

## Overview

Replace the static date display and "Today/Yesterday/+Nd" pill badge in the Home screen date nav bar with a tappable date that opens a custom month-grid calendar sheet. Today's date is signalled by accent-coloured text instead of a badge.

---

## 1. Date Nav Bar Changes

**Before:**
```
[←]  Thu, Jun 5  [Today]  [→]  [👁]
```

**After:**
```
[←]  📅 Thu, Jun 5  [→]  [👁]
```

- Remove the pill badge (`Today` / `Yesterday` / `+Nd`) entirely.
- Wrap the date text in a `Pressable` that opens the calendar sheet.
- Add a small calendar icon (`cal` or similar from the `Icon` component) to the left of the date text to signal interactivity.
- When `dayOffset === 0` (viewing today), render the date text in `theme.accent`; otherwise `C.onSurface`.
- The `[←]` and `[→]` chevrons continue to decrement/increment `dayOffset` as before.

---

## 2. Calendar Sheet

A bottom sheet using the existing `Sheet` component.

### Layout

```
┌──────────────────────────────┐
│  ‹        June 2026        › │  ← month nav
│  Su  Mo  Tu  We  Th  Fr  Sa  │  ← weekday labels
│                   1   2   3  │
│   4   5   6   7   8   9  10  │
│  11  12  13  14  15  16  17  │
│  18  19  20  21  22  23  24  │
│  25  26  27  28  29  30      │
└──────────────────────────────┘
```

### Cell states

| State | Visual |
|---|---|
| Today | Filled accent circle behind number |
| Selected (currently viewed day) | Accent-coloured border ring |
| Today + Selected | Filled accent circle + no separate ring needed |
| Future date (beyond today) | Dimmed text (`C.onFaint`) — tappable but navigable |
| Normal past date | `C.onSurface` text |

### Behaviour

- Sheet opens on the month containing the currently viewed `dateISO` (not necessarily the current month).
- `[‹]` / `[›]` buttons navigate months; they do **not** change the selected date.
- Tapping a date calls `onSelect(dateISO)`, which closes the sheet.
- No restriction on selecting past or future dates.

---

## 3. Architecture

### New file: `src/features/home/DatePickerSheet.tsx`

Self-contained component with its own month-navigation state.

**Props:**
```ts
interface DatePickerSheetProps {
  open: boolean;
  onClose: () => void;
  selectedDateISO: string;       // ISO date string of currently viewed day
  onSelect: (dateISO: string) => void;
}
```

**Internal state:**
- `viewMonth: { year: number; month: number }` — initialised from `selectedDateISO` when sheet opens.

**Helpers (internal):**
- `daysInMonth(year, month)` — returns number of days
- `firstWeekdayOf(year, month)` — returns 0–6 for the starting column offset
- `localDateISO(date)` — can be copied from or shared with `HomeScreen.tsx`

### Changes to `HomeScreen.tsx`

1. Remove the pill badge `Pressable` and its styles.
2. Wrap `displayDate` text in a `Pressable` that sets `calendarOpen: boolean` state.
3. Add calendar icon next to date text.
4. Colour date text: `dayOffset === 0 ? theme.accent : C.onSurface`.
5. Add `<DatePickerSheet>` at the bottom of the render tree.
6. On `onSelect`: compute `setDayOffset(daysBetween(today, selectedDateISO))`.

**`daysBetween` helper (inline in HomeScreen):**
```ts
function isoToLocalDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime() / 86400000;
}
function daysBetween(from: string, to: string): number {
  return Math.round(isoToLocalDay(to) - isoToLocalDay(from));
}
```
Using the local `Date(y, m-1, d)` constructor avoids the UTC-midnight offset issue that `new Date('YYYY-MM-DD')` has in non-UTC timezones.

---

## 4. Styling Notes

- Use `C.*` colour constants and `theme.accent` — no hardcoded colours.
- Calendar grid uses a 7-column `flexWrap: 'wrap'` or explicit row layout — each cell is `(sheetWidth - padding) / 7` wide.
- Cell height = cell width (square cells).
- Month header and weekday labels use `C.onVar` for secondary text.
- No new dependencies required.

---

## 5. Out of Scope

- Swipe-to-dismiss month navigation (tap buttons only).
- Range selection.
- Marking days that have entries (can be added later).
