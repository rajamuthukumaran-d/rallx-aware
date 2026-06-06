# Date Picker Enhancements — Design Spec

**Date:** 2026-06-05
**Feature:** Four improvements to the existing `DatePickerSheet` and `HomeScreen` date nav bar

---

## Overview

Four targeted enhancements to the date picker and home screen nav:

1. Fixed sheet height (always 6 grid rows)
2. Inline month/year picker lists (tap label → list replaces grid)
3. Home nav bar layout — chevron group left, eye toggle right
4. "Today" button at the bottom of the calendar sheet

---

## 1. Fixed Sheet Height

**Problem:** The calendar grid currently renders 4–6 rows depending on how many weeks a month spans, causing the sheet to resize between months.

**Fix:** Always pad the cell array to exactly 42 entries (6 rows × 7 columns). Extra cells render as empty non-interactive spacers. The grid is always 6 rows tall regardless of month.

**Change:** In `DatePickerSheet.tsx`, replace:
```ts
while (cells.length % 7 !== 0) cells.push(null);
```
with:
```ts
while (cells.length < 42) cells.push(null);
```

`maxH` on the `Sheet` is bumped from `420` to `520` to comfortably fit: month nav + weekday row + 6 grid rows + Today button.

---

## 2. Inline Month / Year Picker Lists

### Header Change

The single `"June 2026"` label is split into two separate `Pressable` labels:

```
[‹]   [June]  [2026]   [›]
```

Each label has a subtle chevron-down icon to signal it's tappable.

### Picker Mode State

A new `pickerMode: null | 'month' | 'year'` state controls what is shown in the grid area:

| `pickerMode` | Grid area shows |
|---|---|
| `null` | Normal day grid |
| `'month'` | Scrollable month list |
| `'year'` | Scrollable year list |

The `[‹]` / `[›]` chevrons are hidden while `pickerMode !== null`.

### Month List

- All 12 months listed vertically in a `ScrollView`
- Each row: month name, full width, `paddingVertical: 12`
- Selected month: accent-coloured background pill (rounded, full row width) with white text — matches day cell style
- Future months (when `viewYear === todayYear` and month index > `todayMonth`): `C.onFaint` text, `disabled`
- Tapping a month: sets `viewMonth`, resets `pickerMode` to `null`

### Year List

- Scrollable vertical list of years from `2020` → current year
- Each row: year number, same row style as month list
- Selected year: accent text
- Tapping a year: sets `viewYear`, resets `pickerMode` to `null`
- Rendered as a `FlatList` with `initialScrollIndex` set to the selected year's index so it opens pre-scrolled to the right position

### Closing the Picker

- Tapping the active label again toggles the picker closed (sets `pickerMode` to `null`)
- Tapping the Today button (see §4) closes any open picker and jumps to today

---

## 3. Home Nav Bar Layout

**Before:**
```
[←]  [📅 Thu, Jun 5]  [→]  [👁]
      flex: 1 (centered)
```

**After:**
```
[←] [📅 Thu, Jun 5] [→]              [👁]
└──── left group (auto-width) ────┘   right
```

### Implementation

- The outer `dateNav` `View` uses `flexDirection: 'row'` + `justifyContent: 'space-between'` + `alignItems: 'center'`
- A new inner `View` wraps `[←]`, `[datePressable]`, `[→]` — `flexDirection: 'row'`, `alignItems: 'center'`, no `flex`
- The `datePressable` style drops `flex: 1`; it becomes `flexDirection: 'row'`, `alignItems: 'center'`, `gap: 6` (auto-width, hugs content)
- The eye toggle `Pressable` sits outside the inner group, pushed right by `justifyContent: 'space-between'`

---

## 4. Today Button

A full-width filled accent button pinned at the bottom of the sheet.

**Appearance:**
- Background: `theme.accent`
- Text: `'Today'`, white, `fontWeight: '700'`, `fontSize: 15`
- Border radius: `999` (pill shape)
- Margin: `16px` horizontal, `12px` top, `16px` bottom
- Height: `44px`

**Behaviour:**
- Resets `pickerMode` to `null` (closes any open picker list)
- Sets `viewYear` / `viewMonth` to today's year/month
- Calls `onSelect(todayISO)` then `onClose()`

---

## 5. Architecture — Files Changed

| File | Change |
|---|---|
| `src/features/home/DatePickerSheet.tsx` | All four enhancements live here |
| `src/features/home/HomeScreen.tsx` | Nav bar layout change only (§3) |

---

## 6. Out of Scope

- Swiping to change months (tap buttons only)
- Years before 2020
- Range selection
- Marking days that have journal entries
