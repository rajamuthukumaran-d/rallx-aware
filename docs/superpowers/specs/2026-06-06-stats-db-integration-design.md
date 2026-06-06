# Stats Page — DB Integration Design

**Date:** 2026-06-06
**Branch:** feat/stats
**Scope:** Wire the Stats screen to real SQLite data. Replace WEEK_STATS mock with live DB aggregations. Bar chart deferred to a follow-up.

---

## 1. Goal

The Stats screen currently renders hardcoded mock data (`WEEK_STATS`). The range toggle (Today / This Week / This Month) is present but inert. This spec covers making the screen fully data-driven: real category hours, real average productivity with trend comparison, and a real top-category card — all powered by the existing op-sqlite database.

---

## 2. Architecture

Three layers, one new file per layer:

```
DB (op-sqlite / drizzle)
  └─ src/db/statsRepository.ts        ← new: SQL GROUP BY query
       └─ src/hooks/use-stats.ts      ← new: range math + two repo calls
            └─ src/features/stats/StatsScreen.tsx  ← updated: consume hook
```

No changes to `Donut.tsx`, `entryRepository.ts`, `schema.ts`, or `client.ts`.

---

## 3. Data Layer — `src/db/statsRepository.ts`

### Function

```ts
export type StatRow = { categoryId: number; hours: number; avgProd: number };

export async function getStatsByRange(start: string, end: string): Promise<StatRow[]>
```

- `start` and `end` are local ISO-8601 strings (no Z suffix), matching the `entry_time` column format (e.g. `2026-06-06T00:00:00`).
- `end` is exclusive — query uses `>= start AND < end`.

### Query (via drizzle-orm)

```sql
SELECT   ea.category_id,
         SUM(ea.ratio)        AS hours,
         AVG(e.productivity)  AS avg_prod
FROM     entries e
JOIN     entry_activities ea ON ea.entry_id = e.id
WHERE    e.entry_time >= :start AND e.entry_time < :end
GROUP BY ea.category_id
ORDER BY hours DESC
```

Each entry represents exactly 1 hour; `SUM(ratio)` across activities gives fractional hours per category. `AVG(productivity)` is weighted implicitly because every activity row for an entry carries the same productivity value.

Returns `[]` when no entries exist in the range — callers must handle empty.

---

## 4. Hook — `src/hooks/use-stats.ts`

### Signature

```ts
export type StatsResult = {
  donutData:   { cat: string; hours: number }[];
  tableData:   { cat: string; hours: number; avg: number }[];
  totalHours:  number;
  avgProd:     number;
  prevAvgProd: number | null;   // null when previous period has no entries
  topCat:      { categoryId: number } | null;
  loading:     boolean;
};

export function useStats(range: 'today' | 'week' | 'month'): StatsResult
```

### Date Range Logic (plain JS — no new dependency)

| Range   | Current window                                    | Previous window                        |
|---------|---------------------------------------------------|----------------------------------------|
| `today` | `[today 00:00, tomorrow 00:00)`                   | `[yesterday 00:00, today 00:00)`       |
| `week`  | `[this Monday 00:00, next Monday 00:00)`          | 7 days earlier (last Mon → this Mon)   |
| `month` | `[1st of current month 00:00, 1st of next month)` | same window shifted back one month     |

All boundaries are formatted as local ISO-8601 strings (no `Z` suffix) to match `entry_time` column values.

### Computation

1. Call `getStatsByRange(start, end)` for current period → `rows`
2. Call `getStatsByRange(prevStart, prevEnd)` for previous period → `prevRows`
3. `donutData` = `rows.map(r => ({ cat: String(r.categoryId), hours: r.hours }))`
4. `tableData` = `rows.map(r => ({ cat: String(r.categoryId), hours: r.hours, avg: r.avgProd }))`
5. `totalHours` = `rows.reduce((s, r) => s + r.hours, 0)`
6. `avgProd` = weighted mean: `sum(hours * avgProd) / totalHours` (or `0` when empty)
7. `prevAvgProd` = same calculation on `prevRows`; `null` when `prevRows` is empty
8. `topCat` = `rows[0]` (already sorted DESC by hours); `null` when empty

Both fetches run in parallel via `Promise.all`.

---

## 5. Screen Updates — `src/features/stats/StatsScreen.tsx`

### Removals

- Remove `WEEK_STATS` import from `@/data/mock-data`
- Remove hardcoded `sorted`, `total` derivations from mock

### Additions

- Call `useStats(range)` — destructure all fields
- **Loading state:** render a centered `ActivityIndicator` (from `react-native`) while `loading === true`
- **Empty state:** when `donutData.length === 0` and `!loading`, replace the donut card and table with a single card containing the text "No entries yet for this period"

### Wiring

| UI element            | Data source                                                                   |
|-----------------------|-------------------------------------------------------------------------------|
| Donut chart           | `donutData` + `getCatMap(cats)` — `cat` field is `String(categoryId)`        |
| Donut center label    | `totalHours.toFixed(0) + "h"`                                                 |
| Legend rows           | Same `donutData`                                                              |
| Avg. Productivity num | `avgProd.toFixed(1)`                                                          |
| Trend arrow + delta   | Shown only when `prevAvgProd !== null`; delta = `avgProd - prevAvgProd`; arrow direction + color based on sign |
| Top Category card     | `CAT[topCat.categoryId]` lookup — icon + name; "—" when `topCat === null`     |
| Category table rows   | `tableData`                                                                   |

---

## 6. What Is Not Changing

- `Donut.tsx` — already accepts `cat: string`; no changes needed
- `entryRepository.ts` — no new queries added
- `schema.ts`, `client.ts` — untouched
- Bar chart — deferred; not part of this spec

---

## 7. Out of Scope (deferred)

- Bar chart (daily entries colored by avg productivity) — follow-up task
- Custom date range picker — v1.1 per PRD
- Indexes on `entry_time` / `category_id` — can be added in a separate migration if query performance becomes an issue at scale
