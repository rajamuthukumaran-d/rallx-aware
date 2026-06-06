# Category Detail Sheet — Design Spec

**Date:** 2026-06-07
**Branch:** feat/stats

---

## Overview

Tapping a category row in the stats table opens a bottom sheet showing all entries for that category within the currently selected time range, grouped by date (for week/month views).

---

## Data Layer

### New DB function

Add to `src/db/statsRepository.ts`:

```ts
getEntriesByCategoryAndRange(categoryId: number, start: string, end: string): Promise<EntryWithActivities[]>
```

Single query — `entries INNER JOIN entryActivities` filtered by `categoryId = ?`, `entryTime >= start`, `entryTime < end`, ordered by `entryTime ASC`. Returns full `EntryWithActivities[]` (all activities on each entry, not just the tapped category's — needed for the ratio bar and chips to render correctly).

Implementation:
1. Query distinct entry IDs where `entryActivities.categoryId = categoryId` and `entryTime` is in range.
2. Fetch those full entry rows from `entries`.
3. Call `attachActivities` (same helper as in `entryRepository.ts`) to attach **all** activities per entry.
4. Return ordered by `entryTime ASC`.

Using `attachActivities` (rather than selecting from the JOIN directly) ensures each entry appears exactly once with its complete activity list — needed for the ratio bar and chips to render correctly.

### New hook

**File:** `src/hooks/use-category-entries.ts`

```ts
useCategoryEntries(
  catId: string | null,
  range: 'today' | 'week' | 'month'
): { groups: { date: string; label: string; entries: EntryWithActivities[] }[]; loading: boolean }
```

- Returns early with empty groups when `catId` is null (sheet closed).
- Reuses `getRangeBounds` — extract it from `use-stats.ts` into a shared `src/utils/range-bounds.ts` utility so both hooks import it.
- Groups entries by the date portion of `entryTime` (first 10 chars: `YYYY-MM-DD`).
- `label` is a human-readable string: `"Today"` for today range; `"Mon, Jun 2"` format for week/month.
- Re-fetches when `catId` or `range` changes.
- Converts `catId: string` to `number` via `parseInt(catId, 10)` before calling `getEntriesByCategoryAndRange`.

### Shared utility

**File:** `src/utils/range-bounds.ts`

Extract `getRangeBounds` and its helpers (`pad`, `toLocalISO`) from `use-stats.ts` into this file. Both `use-stats.ts` and `use-category-entries.ts` import from here.

---

## UI

### Trigger

Each data row in the stats table (`displayData.map(...)`) becomes a `Pressable`. Tapping sets `selectedCatId: string | null` state in `StatsScreen`. The existing sort arrow `Pressable` cells in the header are unaffected.

State added to `StatsScreen`:
```ts
const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
```

### `CategoryDetailSheet`

**File:** `src/features/stats/CategoryDetailSheet.tsx`

Props:
```ts
{
  open: boolean;
  onClose: () => void;
  catId: string | null;
  range: 'today' | 'week' | 'month';
  CAT: Record<string, Category>;
}
```

Uses the existing `Sheet` component with `maxH={640}`.

**Header:**
- Left: colour dot + category name (large, bold)
- Right: total entry count + range label (e.g. "12 entries · This Week")

**Body — Today range:**
Flat list of `EntryCard` components, no date grouping needed.

**Body — Week / Month range:**
Date section headers above each day's group. Header format: `"Mon, Jun 2"`. Days with no entries for this category are omitted.

**Entry cards:**
Use the existing `EntryCard` from `src/features/home/EntryCard.tsx`. Pass `entry` only — no `onPress`, `onLongPress`, `selected`, or `selecting` props (read-only context).

**Loading state:**
`ActivityIndicator` centered in the sheet body while `loading` is true.

**Empty state:**
If `groups` is empty and not loading, show: category icon + `"No entries for this period"` text, centered.

### Wire-up in `StatsScreen`

```tsx
<CategoryDetailSheet
  open={selectedCatId !== null}
  onClose={() => setSelectedCatId(null)}
  catId={selectedCatId}
  range={range}
  CAT={CAT}
/>
```

---

## File Map

| File | Change |
|---|---|
| `src/utils/slotUtils.ts` | New — move from `src/features/home/slotUtils.ts` |
| `src/features/home/slotUtils.ts` | Delete after moving |
| `src/components/EntryCard.tsx` | New — move from `src/features/home/EntryCard.tsx`, update `slotUtils` import to `@/utils/slotUtils` |
| `src/features/home/EntryCard.tsx` | Delete after moving |
| `src/features/home/HomeScreen.tsx` | Update import: `EntryCard` → `@/components/EntryCard`, `slotUtils` → `@/utils/slotUtils` |
| `src/features/home/DatePickerSheet.tsx` | Update import: `slotUtils` → `@/utils/slotUtils` |
| `src/utils/range-bounds.ts` | New — extract `getRangeBounds`, `pad`, `toLocalISO` from `use-stats.ts` |
| `src/hooks/use-stats.ts` | Modify — import `getRangeBounds` from `@/utils/range-bounds` instead of defining it |
| `src/db/statsRepository.ts` | Add `getEntriesByCategoryAndRange` |
| `src/hooks/use-category-entries.ts` | New hook |
| `src/features/stats/CategoryDetailSheet.tsx` | New component |
| `src/features/stats/StatsScreen.tsx` | Add `selectedCatId` state, row Pressable, `CategoryDetailSheet` usage |

---

## Out of Scope

- Editing or deleting entries from this sheet.
- Navigating to the entry edit screen from a card tap.
- Persisting the selected category across tab switches.
