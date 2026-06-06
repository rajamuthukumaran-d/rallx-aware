# Stats Table Sort & Filter — Design Spec

**Date:** 2026-06-06
**Branch:** feat/stats

---

## Overview

Add column sorting and row filtering to the stats table in `StatsScreen`. A single funnel icon above the table opens a filter sheet. Sorting is triggered by tapping column headers directly. Both features are independent and composable — sort and filter can be active simultaneously.

---

## Table Columns

The table has four columns: **Category**, **Hours**, **%**, **Avg.**

| Column | Data field | Sortable | Filterable |
|---|---|---|---|
| Category | `CAT[d.cat].name` | Yes (alpha) | Yes (name search + pill selection) |
| Hours | `d.hours` | Yes (numeric) | Yes (min–max range) |
| % | computed `(d.hours / totalHours) * 100` | Yes (numeric) | No (derived from hours, redundant) |
| Avg. | `d.avg` | Yes (numeric) | Yes (min–max range) |

> **% is not independently filterable** — filtering hours implicitly filters %, and adding a separate % filter would create confusing overlaps.

---

## Sorting

### Behaviour

- Tapping a column header toggles sort order: **ASC → DESC → off** (back to default hours-DESC order from the hook).
- Only one column can be sorted at a time. Tapping a different column clears the previous sort.
- The active sort column shows a small arrow indicator (↑ or ↓) inline with the header text.
- Default order (no active sort) is hours descending, as today.

### Sort indicator

The header text and arrow sit together in a `Pressable` wrapping the full header cell, giving a large tap target. The arrow uses a compact icon from the existing `Icon` component (`chevU` / `chevD`).

### State

```ts
type SortState = {
  col: 'category' | 'hours' | 'pct' | 'avg' | null;
  dir: 'asc' | 'desc';
};
```

Sorting is applied client-side on `tableData` from `useStats` — no DB changes needed.

---

## Filter Sheet

### Entry point

A funnel icon button sits at the top-right of the table card header row (same row as the "Category / Hours / % / Avg." labels). When any filter is active, the icon shows a small accent-coloured dot badge.

### Sheet structure

Uses the existing `Sheet` component (`src/components/Sheet.tsx`) which handles the animated slide-up, backdrop, and swipe-down dismiss. Three sections:

#### 1. Hours range

```
[ Hours ]
  [ 0.0 ]  to  [ — ]
```

Two `TextInput` fields (numeric keyboard). Left = min, right = max. Empty = no bound applied. Section title: "Hours".

#### 2. Avg. Productivity range

```
[ Avg. Productivity ]
  [ 0.0 ]  to  [ — ]
```

Same layout as Hours. Section title: "Avg. Productivity".

#### 3. Category search + pills

- A search `TextInput` with a 🔍 placeholder.
- As the user types, a dropdown list appears below the input showing matching categories (name + colour dot). Tapping a result adds it as a selected category.
- Selected categories render as dismissible pills below the search bar. Each pill shows the category colour dot, name, and a × button.
- If one or more categories are selected, only those categories are shown in the table (whitelist). If none are selected, all categories pass through.

### Apply / Reset

- **Apply Filters** button at the bottom closes the sheet and applies all three filter states together.
- A **Reset** text link in the sheet header clears all filter state.
- Closing via backdrop tap or swipe-down discards unsaved changes (sheet state is local until Apply).

### Filter logic

All three filters are ANDed:

```ts
filteredData = tableData
  .filter(row => selectedCats.length === 0 || selectedCats.includes(row.cat))
  .filter(row => (minHours === '' || row.hours >= minHours) && (maxHours === '' || row.hours <= maxHours))
  .filter(row => (minAvg === '' || row.avg >= minAvg) && (maxAvg === '' || row.avg <= maxAvg));
```

---

## Component Structure

All new logic lives inside `StatsScreen.tsx` — no new files needed at this stage.

| Addition | Location |
|---|---|
| `SortState` type | top of `StatsScreen.tsx` |
| `FilterState` type | top of `StatsScreen.tsx` |
| `sortedFilteredData` derived value | inside `StatsScreen` component |
| `FilterSheet` component | below `StatsScreen` in same file |
| Column header `Pressable` wrappers | inside table header render |
| Funnel icon + badge | table card header row |

---

## Visual Details

- Sort arrow: `Icon` component, `chevU`/`chevD`, size 11, accent colour.
- Funnel icon: add `'filter'` entry to `Icon.tsx` (SVG path for a standard funnel shape), size 18, `C.onVar` default, accent colour when active.
- Filter badge: 7×7 circle, `theme.accent` background, positioned absolute top-right of the icon.
- Pills: accent border + tinted background, colour dot, name, × dismiss. Wrap naturally.
- Sheet: use the `Sheet` component from `src/components/Sheet.tsx` directly.

---

## Persistence

- **Sort state persists** across navigation using `react-native-mmkv` (key: `stats-sort-state`). The stored value is `{ col, dir }`. On mount, the stored sort is restored.
- Filter state resets when leaving the Stats tab (not persisted).

---

## Out of Scope

- % column independent filter.
- Sorting the donut or summary cards.
