# Stats DB Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace hardcoded mock data in StatsScreen with live SQLite aggregations, make the range toggle functional, and add loading/empty states.

**Architecture:** A new `statsRepository.ts` runs a single SQL `GROUP BY` query for any date range. A new `useStats` hook computes range boundaries and calls the repo twice (current + previous period). `StatsScreen` consumes the hook and removes all mock imports.

**Tech Stack:** drizzle-orm, op-sqlite, React hooks, react-native (ActivityIndicator)

> **Note:** No git commits — user preference for this session.

---

## File Map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `src/db/statsRepository.ts` | `getStatsByRange(start, end)` — SQL GROUP BY aggregation |
| Create | `src/hooks/use-stats.ts` | `useStats(range)` — range math, parallel fetches, derived values |
| Modify | `src/features/stats/StatsScreen.tsx` | Consume `useStats`, remove mock imports, add loading + empty states |

---

## Task 1: Create `src/db/statsRepository.ts`

**Files:**
- Create: `src/db/statsRepository.ts`

### Background

The existing `entryRepository.ts` only fetches entries for a single date. Stats needs a `GROUP BY` aggregation across a date range. This lives in a new repository file to keep concerns separated, following the existing `categoryRepository.ts` / `entryRepository.ts` pattern.

The query joins `entries` → `entry_activities`, groups by `category_id`, and returns `SUM(ratio)` as hours (each entry = 1 h, ratio distributes it across categories) and `AVG(productivity)` as the mean productivity for that category in the period.

- [ ] **Step 1: Create the file**

`src/db/statsRepository.ts`:

```ts
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { db } from './client';
import { entries, entryActivities } from './schema';

export type StatRow = { categoryId: number; hours: number; avgProd: number };

export async function getStatsByRange(start: string, end: string): Promise<StatRow[]> {
  const rows = await db
    .select({
      categoryId: entryActivities.categoryId,
      hours: sql<number>`SUM(${entryActivities.ratio})`,
      avgProd: sql<number>`AVG(${entries.productivity})`,
    })
    .from(entries)
    .innerJoin(entryActivities, eq(entryActivities.entryId, entries.id))
    .where(and(gte(entries.entryTime, start), lt(entries.entryTime, end)))
    .groupBy(entryActivities.categoryId)
    .orderBy(sql`SUM(${entryActivities.ratio}) DESC`);
  return rows;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware
pnpm run lint
```

Expected: no errors in `statsRepository.ts`.

---

## Task 2: Create `src/hooks/use-stats.ts`

**Files:**
- Create: `src/hooks/use-stats.ts`

### Background

The hook owns all date-range logic (plain JS, no new dependency) and returns a single `StatsResult` object that `StatsScreen` can destructure directly. Both the current and previous period are fetched in parallel via `Promise.all`. The hook re-runs whenever `range` changes (standard `useEffect` dependency).

**Date range rules:**
- `today` → `[today 00:00, tomorrow 00:00)` / prev = yesterday
- `week` → `[this Monday 00:00, next Monday 00:00)` / prev = 7 days earlier (last Mon → this Mon)
- `month` → `[1st of current month, 1st of next month)` / prev = same window last month

"This Monday" = most recent Monday on or before today; on a Sunday, that is 6 days ago.

All date strings are local ISO-8601 with no `Z` suffix (e.g. `2026-06-06T00:00:00`) to match the `entry_time` column format.

`avgProd` is hours-weighted across categories: `Σ(hours_i × avgProd_i) / totalHours`. This gives a more accurate overall productivity score than a simple mean of per-category averages.

- [ ] **Step 1: Create the file**

`src/hooks/use-stats.ts`:

```ts
import { useState, useEffect } from 'react';
import { getStatsByRange } from '@/db/statsRepository';
import type { StatRow } from '@/db/statsRepository';

export type StatsResult = {
  donutData:   { cat: string; hours: number }[];
  tableData:   { cat: string; hours: number; avg: number }[];
  totalHours:  number;
  avgProd:     number;
  prevAvgProd: number | null;
  topCat:      { categoryId: number } | null;
  loading:     boolean;
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getRangeBounds(range: 'today' | 'week' | 'month'): [string, string, string, string] {
  const now = new Date();

  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const prevStart = new Date(start);
    prevStart.setDate(start.getDate() - 1);
    return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(start)];
  }

  if (range === 'week') {
    const day = now.getDay(); // 0=Sun … 6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);
    const nextMonday = new Date(monday);
    nextMonday.setDate(monday.getDate() + 7);
    const prevMonday = new Date(monday);
    prevMonday.setDate(monday.getDate() - 7);
    return [toLocalISO(monday), toLocalISO(nextMonday), toLocalISO(prevMonday), toLocalISO(monday)];
  }

  // month
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevEnd = new Date(start);
  return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(prevEnd)];
}

function weightedAvg(rows: StatRow[]): number {
  const total = rows.reduce((s, r) => s + r.hours, 0);
  if (total === 0) return 0;
  return rows.reduce((s, r) => s + r.hours * r.avgProd, 0) / total;
}

const EMPTY: Omit<StatsResult, 'loading'> = {
  donutData: [],
  tableData: [],
  totalHours: 0,
  avgProd: 0,
  prevAvgProd: null,
  topCat: null,
};

export function useStats(range: 'today' | 'week' | 'month'): StatsResult {
  const [data, setData] = useState<Omit<StatsResult, 'loading'>>(EMPTY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const [start, end, prevStart, prevEnd] = getRangeBounds(range);
      const [rows, prevRows] = await Promise.all([
        getStatsByRange(start, end),
        getStatsByRange(prevStart, prevEnd),
      ]);
      if (cancelled) return;

      const totalHours = rows.reduce((s, r) => s + r.hours, 0);
      setData({
        donutData: rows.map((r) => ({ cat: String(r.categoryId), hours: r.hours })),
        tableData: rows.map((r) => ({ cat: String(r.categoryId), hours: r.hours, avg: r.avgProd })),
        totalHours,
        avgProd: weightedAvg(rows),
        prevAvgProd: prevRows.length > 0 ? weightedAvg(prevRows) : null,
        topCat: rows.length > 0 ? { categoryId: rows[0].categoryId } : null,
      });
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [range]);

  return { ...data, loading };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm run lint
```

Expected: no errors in `use-stats.ts`.

---

## Task 3: Update `src/features/stats/StatsScreen.tsx`

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx`

### Background

The screen currently imports `WEEK_STATS` from `@/data/mock-data` and uses hardcoded values for avg productivity, top category, and trend. All of that gets replaced by `useStats(range)`. The `Donut` component's `cat` field already accepts `string`, so `String(categoryId)` maps cleanly into the existing `getCatMap(cats)` lookup — no changes to `Donut.tsx`.

New behaviors:
- **Loading:** show a centered `ActivityIndicator` while `loading === true`
- **Empty:** when `donutData.length === 0` and not loading, replace donut card + table with an "No entries yet" card
- **Trend:** render arrow + delta only when `prevAvgProd !== null`; arrow is `"up"` when delta ≥ 0, `"down"` otherwise; color is `C.green` / `C.red` respectively

- [ ] **Step 1: Replace the entire file**

`src/features/stats/StatsScreen.tsx`:

```tsx
import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Header } from '@/components/Header';
import { Donut } from '@/components/Donut';
import { Icon } from '@/components/Icon';
import { getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { useStats } from '@/hooks/use-stats';
import { C, cardStyle, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function StatsScreen() {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  const [range, setRange] = useState<'today' | 'week' | 'month'>('week');

  const { donutData, tableData, totalHours, avgProd, prevAvgProd, topCat, loading } = useStats(range);

  const delta = prevAvgProd !== null ? avgProd - prevAvgProd : null;
  const topCatEntry = topCat ? CAT[topCat.categoryId] : null;

  return (
    <View style={styles.container}>
      <Header title="Stats" subtitle="Insights" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        <View style={styles.toggle}>
          {(['today', 'week', 'month'] as const).map((k) => {
            const labels = { today: 'Today', week: 'This Week', month: 'This Month' };
            const on = range === k;
            return (
              <Pressable key={k} onPress={() => setRange(k)}
                style={[styles.toggleBtn, { backgroundColor: on ? theme.accent : 'transparent', flex: 1 }]}>
                <Text style={[styles.toggleTxt, { color: on ? '#fff' : C.onVar }]}>{labels[k]}</Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : donutData.length === 0 ? (
          <View style={[cardStyle(theme), styles.emptyCard]}>
            <Text style={styles.emptyText}>No entries yet for this period</Text>
          </View>
        ) : (
          <>
            <View style={[cardStyle(theme), styles.donutCard]}>
              <View style={{ position: 'relative' }}>
                <Donut data={donutData} cats={CAT} />
                <View style={styles.donutCenter}>
                  <Text style={styles.totalHours}>{totalHours.toFixed(0)}h</Text>
                  <Text style={styles.tracked}>tracked</Text>
                </View>
              </View>
              <View style={styles.legend}>
                {donutData.map((d) => (
                  <View key={d.cat} style={styles.legendRow}>
                    <View style={[styles.dot, { backgroundColor: CAT[d.cat]?.color }]} />
                    <Text style={styles.legendLabel} numberOfLines={1}>{CAT[d.cat]?.icon} {CAT[d.cat]?.name}</Text>
                    <Text style={styles.legendPct}>{totalHours > 0 ? Math.round(d.hours / totalHours * 100) : 0}%</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.summaryRow}>
              <View style={[cardStyle(theme), styles.summaryCard]}>
                <Text style={styles.summaryTitle}>Avg. Productivity</Text>
                <View style={styles.summaryVal}>
                  <Text style={styles.bigNum}>{avgProd.toFixed(1)}</Text>
                  {delta !== null && (
                    <View style={styles.delta}>
                      <Icon name={delta >= 0 ? 'up' : 'down'} size={14} color={delta >= 0 ? C.green : C.red} />
                      <Text style={[styles.deltaNum, { color: delta >= 0 ? C.green : C.red }]}>
                        {Math.abs(delta).toFixed(1)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={[cardStyle(theme), styles.summaryCard]}>
                <Text style={styles.summaryTitle}>Top Category</Text>
                <View style={styles.topCat}>
                  {topCatEntry ? (
                    <>
                      <Text style={{ fontSize: 20 }}>{topCatEntry.icon}</Text>
                      <Text style={styles.topCatName}>{topCatEntry.name}</Text>
                    </>
                  ) : (
                    <Text style={styles.topCatName}>—</Text>
                  )}
                </View>
              </View>
            </View>

            <View style={[cardStyle(theme), { overflow: 'hidden' }]}>
              <View style={styles.tableHeader}>
                {['Category', 'Hours', '%', 'Avg.'].map((h, i) => (
                  <Text key={h} style={[styles.tableHead, i > 0 && { textAlign: 'right' }]}>{h}</Text>
                ))}
              </View>
              {tableData.map((d, i) => (
                <View key={d.cat} style={[styles.tableRow, { backgroundColor: i % 2 ? 'transparent' : 'rgba(255,255,255,0.025)' }]}>
                  <View style={styles.catCell}>
                    <View style={[styles.catDot, { backgroundColor: CAT[d.cat]?.color }]} />
                    <Text style={styles.catName} numberOfLines={1}>{CAT[d.cat]?.name}</Text>
                  </View>
                  <Text style={styles.tableNum}>{d.hours.toFixed(1)}</Text>
                  <Text style={styles.tableNum}>{totalHours > 0 ? Math.round(d.hours / totalHours * 100) : 0}</Text>
                  <Text style={[styles.tableNum, { fontWeight: '700', color: d.avg > 3 ? C.green : C.red }]}>{d.avg.toFixed(1)}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  toggle: { flexDirection: 'row', backgroundColor: C.surfaceLow, borderRadius: 999, padding: 4, marginBottom: 18 },
  toggleBtn: { paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  toggleTxt: { fontSize: 13, fontWeight: '700' },
  loadingBox: { flex: 1, alignItems: 'center', paddingTop: 80 },
  emptyCard: { padding: 32, alignItems: 'center' },
  emptyText: { fontSize: 14, color: C.onVar, fontWeight: '600' },
  donutCard: { padding: 18, flexDirection: 'row', gap: 18, alignItems: 'center', marginBottom: 13 },
  donutCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  totalHours: { fontSize: 27, fontWeight: '700', color: C.onSurface, lineHeight: 30 },
  tracked: { fontSize: 11, color: C.onVar, fontWeight: '600', marginTop: 3 },
  legend: { flex: 1, gap: 9 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  legendLabel: { flex: 1, fontSize: 12.5, color: C.onSurface, fontWeight: '600' },
  legendPct: { fontSize: 12.5, color: C.onVar, fontWeight: '600' },
  summaryRow: { flexDirection: 'row', gap: 13, marginBottom: 13 },
  summaryCard: { flex: 1, padding: 15 },
  summaryTitle: { fontSize: 11.5, color: C.onFaint, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryVal: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  bigNum: { fontSize: 28, fontWeight: '700', color: C.onSurface },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  deltaNum: { fontSize: 13, fontWeight: '700' },
  topCat: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  topCatName: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  tableHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10 },
  tableHead: { flex: 1, fontSize: 11, fontWeight: '700', color: C.onFaint, textTransform: 'uppercase', letterSpacing: 0.4 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11 },
  catCell: { flex: 1.6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  catDot: { width: 8, height: 8, borderRadius: 2.5 },
  catName: { fontSize: 13, color: C.onSurface, fontWeight: '600', flex: 1 },
  tableNum: { flex: 0.8, textAlign: 'right', fontSize: 13, color: C.onVar },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm run lint
```

Expected: no errors.

- [ ] **Step 3: Verify in the app**

Start the dev server and open the Stats tab:

```bash
pnpm run android
```

Checks:
1. **Empty state:** if no entries exist, see "No entries yet for this period" card
2. **With data:** add an entry on Home, return to Stats — donut, table, and summary cards show real values
3. **Range toggle:** switching Today / This Week / This Month triggers a reload (spinner appears briefly) and data updates
4. **Trend arrow:** appears only when there are entries in both the current and previous period; points up (green) when current avg > previous, down (red) otherwise
5. **Top category:** shows the category with the most logged hours for the period
