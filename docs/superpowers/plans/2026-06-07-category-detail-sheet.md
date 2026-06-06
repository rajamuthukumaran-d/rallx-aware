# Category Detail Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tapping a category row in the stats table opens a bottom sheet showing all entries for that category in the selected time range, grouped by date.

**Architecture:** Shared utilities (`slotUtils`, `rangeBounds`) move to `src/utils/`. `EntryCard` moves to `src/components/` for reuse. A new DB function + hook fetches and groups entries by category and date range. A new `CategoryDetailSheet` renders them using the existing `EntryCard` and `Sheet` components.

**Tech Stack:** React Native, Drizzle ORM (op-sqlite), existing `Sheet` + `EntryCard` components, `@/storage` MMKV.

> **Note:** Do NOT commit any changes to git.

---

## File Map

| File | Action |
|---|---|
| `src/utils/slotUtils.ts` | Create — moved from `src/features/home/slotUtils.ts` |
| `src/features/home/slotUtils.ts` | Delete |
| `src/components/EntryCard.tsx` | Create — moved from `src/features/home/EntryCard.tsx`, updated import |
| `src/features/home/EntryCard.tsx` | Delete |
| `src/features/home/HomeScreen.tsx` | Modify — update `EntryCard` + `slotUtils` imports |
| `src/features/home/DatePickerSheet.tsx` | Modify — update `slotUtils` import |
| `src/utils/range-bounds.ts` | Create — extracted from `src/hooks/use-stats.ts` |
| `src/hooks/use-stats.ts` | Modify — import `getRangeBounds` from `@/utils/range-bounds` |
| `src/db/statsRepository.ts` | Modify — add `getEntriesByCategoryAndRange` |
| `src/hooks/use-category-entries.ts` | Create — new hook |
| `src/features/stats/CategoryDetailSheet.tsx` | Create — new component |
| `src/features/stats/StatsScreen.tsx` | Modify — `selectedCatId` state, Pressable rows, `CategoryDetailSheet` |

---

### Task 1: Move slotUtils to src/utils/

**Files:**
- Create: `src/utils/slotUtils.ts`
- Delete: `src/features/home/slotUtils.ts`
- Modify: `src/features/home/HomeScreen.tsx`
- Modify: `src/features/home/DatePickerSheet.tsx`

- [ ] **Step 1: Create `src/utils/slotUtils.ts` with identical content**

  ```ts
  export function localDateISO(date: Date): string {
    const y = date.getFullYear();
    const mo = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${mo}-${d}`;
  }

  export function formatHour(h: number): string {
    const ampm = h < 12 ? 'AM' : 'PM';
    const display = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${display}:00 ${ampm}`;
  }

  export function slotLabel(entryTime: string): string {
    const h = parseInt(entryTime.slice(11, 13), 10);
    return `${formatHour(h)}–${formatHour(h + 1)}`;
  }
  ```

- [ ] **Step 2: Update `HomeScreen.tsx` — change slotUtils import**

  Line 14 currently reads:
  ```ts
  import { localDateISO, slotLabel } from './slotUtils';
  ```
  Change to:
  ```ts
  import { localDateISO, slotLabel } from '@/utils/slotUtils';
  ```

- [ ] **Step 3: Update `DatePickerSheet.tsx` — change slotUtils import**

  Line 7 currently reads:
  ```ts
  import { localDateISO } from './slotUtils';
  ```
  Change to:
  ```ts
  import { localDateISO } from '@/utils/slotUtils';
  ```

- [ ] **Step 4: Delete the old file**

  ```bash
  rm /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware/src/features/home/slotUtils.ts
  ```

- [ ] **Step 5: Verify lint passes**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

  Expected: 0 errors.

---

### Task 2: Move EntryCard to src/components/

**Files:**
- Create: `src/components/EntryCard.tsx`
- Delete: `src/features/home/EntryCard.tsx`
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Create `src/components/EntryCard.tsx`**

  Same as the existing file but with the `slotUtils` import path updated:

  ```tsx
  import React, { useMemo } from 'react';
  import { View, Text, StyleSheet, Pressable } from 'react-native';
  import { getCatMap } from '@/data/mock-data';
  import { useCategories } from '@/db/CategoryContext';
  import { C, cardStyle, dm } from '@/constants/theme';
  import { useTheme } from '@/hooks/use-theme';
  import { CategoryChip } from '@/components/CategoryChip';
  import { ProdDots } from '@/components/ProdDots';
  import { RatioBar } from '@/components/RatioBar';
  import { Icon } from '@/components/Icon';
  import type { EntryWithActivities } from '@/db/entryRepository';
  import { slotLabel } from '@/utils/slotUtils';

  interface Props {
    entry: EntryWithActivities;
    onPress?: () => void;
    onLongPress?: () => void;
    selected?: boolean;
    selecting?: boolean;
  }

  export function EntryCard({ entry, onPress, onLongPress, selected, selecting }: Props) {
    const theme = useTheme();
    const { cats } = useCategories();
    const m = dm(theme.density);
    const CAT = useMemo(() => getCatMap(cats), [cats]);
    const multi = entry.activities.length > 1;
    const acts = entry.activities.map((a) => ({ cat: String(a.categoryId), ratio: a.ratio }));

    return (
      <Pressable
        style={[
          cardStyle(theme),
          { padding: m.pad, gap: 10 },
          selected && { borderLeftWidth: 3, borderLeftColor: theme.accent },
          selecting && !selected && { opacity: 0.5 },
        ]}
        onPress={onPress}
        onLongPress={onLongPress}
      >
        <View style={styles.row}>
          <Text style={styles.slot}>{slotLabel(entry.entryTime)}</Text>
          <View style={styles.rowRight}>
            {selected && (
              <View style={[styles.checkCircle, { backgroundColor: theme.accent }]}>
                <Icon name="check" size={14} strokeWidth={3} color="#fff" />
              </View>
            )}
            <ProdDots value={entry.productivity} accent={theme.accent} />
          </View>
        </View>
        <View style={styles.chips}>
          {acts.map((a, i) => {
            const c = CAT[a.cat];
            return c ? <CategoryChip key={i} catObj={c} size="sm" /> : null;
          })}
        </View>
        {multi && <RatioBar acts={acts} cats={CAT} height={20} />}
        {!!entry.note && (
          <Text style={[styles.note, { fontSize: m.noteFontSize }]}>{entry.note}</Text>
        )}
      </Pressable>
    );
  }

  const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar, letterSpacing: 0.2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    note: { color: C.onSurface, lineHeight: 20 },
    checkCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
  ```

- [ ] **Step 2: Update `HomeScreen.tsx` — change EntryCard import**

  Line 5 currently reads:
  ```ts
  import { EntryCard } from './EntryCard';
  ```
  Change to:
  ```ts
  import { EntryCard } from '@/components/EntryCard';
  ```

- [ ] **Step 3: Delete the old file**

  ```bash
  rm /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware/src/features/home/EntryCard.tsx
  ```

- [ ] **Step 4: Verify lint passes**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

  Expected: 0 errors.

---

### Task 3: Extract getRangeBounds to src/utils/range-bounds.ts

**Files:**
- Create: `src/utils/range-bounds.ts`
- Modify: `src/hooks/use-stats.ts`

- [ ] **Step 1: Create `src/utils/range-bounds.ts`**

  ```ts
  function pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  export function toLocalISO(d: Date): string {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  export function getRangeBounds(range: 'today' | 'week' | 'month'): [string, string, string, string] {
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
      const day = now.getDay();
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
  ```

- [ ] **Step 2: Update `src/hooks/use-stats.ts` — remove local definitions, import from util**

  Remove lines 16–56 (the `pad`, `toLocalISO`, and `getRangeBounds` function definitions) and add an import at the top:

  ```ts
  import { getRangeBounds } from '@/utils/range-bounds';
  ```

  The file should now start with:
  ```ts
  import { useState, useEffect, useCallback, useRef } from 'react';
  import { useFocusEffect } from 'expo-router';
  import { getStatsByRange, getAvgProdByRange } from '@/db/statsRepository';
  import { useCategories } from '@/db/CategoryContext';
  import { getRangeBounds } from '@/utils/range-bounds';
  ```

  And the `useStats` function body calls `getRangeBounds(range)` unchanged.

- [ ] **Step 3: Verify lint passes**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

  Expected: 0 errors.

---

### Task 4: Add getEntriesByCategoryAndRange to statsRepository

**Files:**
- Modify: `src/db/statsRepository.ts`

- [ ] **Step 1: Add the new imports at the top of `src/db/statsRepository.ts`**

  Current imports:
  ```ts
  import { and, eq, gte, lt, sql } from 'drizzle-orm';
  import { db } from './client';
  import { entries, entryActivities } from './schema';
  ```

  Change to:
  ```ts
  import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
  import { db } from './client';
  import { entries, entryActivities } from './schema';
  import type { EntryWithActivities } from './entryRepository';
  ```

- [ ] **Step 2: Append `getEntriesByCategoryAndRange` to `src/db/statsRepository.ts`**

  Add at the end of the file:

  ```ts
  async function attachActivities(
    entryRows: (typeof entries.$inferSelect)[]
  ): Promise<EntryWithActivities[]> {
    if (entryRows.length === 0) return [];
    const ids = entryRows.map((e) => e.id);
    const acts = await db
      .select()
      .from(entryActivities)
      .where(inArray(entryActivities.entryId, ids));
    return entryRows.map((e) => ({
      ...e,
      activities: acts
        .filter((a) => a.entryId === e.id)
        .map((a) => ({ id: a.id, categoryId: a.categoryId, ratio: a.ratio })),
    }));
  }

  export async function getEntriesByCategoryAndRange(
    categoryId: number,
    start: string,
    end: string
  ): Promise<EntryWithActivities[]> {
    const matched = await db
      .select({ id: entries.id })
      .from(entries)
      .innerJoin(entryActivities, eq(entryActivities.entryId, entries.id))
      .where(
        and(
          eq(entryActivities.categoryId, categoryId),
          gte(entries.entryTime, start),
          lt(entries.entryTime, end)
        )
      );

    if (matched.length === 0) return [];

    const uniqueIds = [...new Set(matched.map((r) => r.id))];
    const entryRows = await db
      .select()
      .from(entries)
      .where(inArray(entries.id, uniqueIds))
      .orderBy(entries.entryTime);

    return attachActivities(entryRows);
  }
  ```

- [ ] **Step 3: Verify lint passes**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

  Expected: 0 errors.

---

### Task 5: Create use-category-entries hook

**Files:**
- Create: `src/hooks/use-category-entries.ts`

- [ ] **Step 1: Create `src/hooks/use-category-entries.ts`**

  ```ts
  import { useState, useEffect } from 'react';
  import { getRangeBounds } from '@/utils/range-bounds';
  import { getEntriesByCategoryAndRange } from '@/db/statsRepository';
  import type { EntryWithActivities } from '@/db/entryRepository';

  export type DayGroup = {
    date: string;
    label: string;
    entries: EntryWithActivities[];
  };

  function dayLabel(dateISO: string, range: 'today' | 'week' | 'month'): string {
    if (range === 'today') return 'Today';
    const d = new Date(`${dateISO}T12:00:00`);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  export function useCategoryEntries(
    catId: string | null,
    range: 'today' | 'week' | 'month'
  ): { groups: DayGroup[]; loading: boolean } {
    const [groups, setGroups] = useState<DayGroup[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
      if (!catId) {
        setGroups([]);
        setLoading(false);
        return;
      }
      let cancelled = false;
      async function load() {
        setGroups([]);
        setLoading(true);
        try {
          const [start, end] = getRangeBounds(range);
          const allEntries = await getEntriesByCategoryAndRange(parseInt(catId, 10), start, end);
          if (cancelled) return;

          const map = new Map<string, EntryWithActivities[]>();
          for (const e of allEntries) {
            const date = e.entryTime.slice(0, 10);
            if (!map.has(date)) map.set(date, []);
            map.get(date)!.push(e);
          }

          setGroups(
            Array.from(map.entries()).map(([date, entries]) => ({
              date,
              label: dayLabel(date, range),
              entries,
            }))
          );
        } catch (err) {
          if (!cancelled) {
            console.error('[useCategoryEntries]', err);
            setGroups([]);
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
      load();
      return () => { cancelled = true; };
    }, [catId, range]);

    return { groups, loading };
  }
  ```

- [ ] **Step 2: Verify lint passes**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

  Expected: 0 errors.

---

### Task 6: Create CategoryDetailSheet component

**Files:**
- Create: `src/features/stats/CategoryDetailSheet.tsx`

- [ ] **Step 1: Create `src/features/stats/CategoryDetailSheet.tsx`**

  ```tsx
  import React from 'react';
  import {
    View, Text, ScrollView, ActivityIndicator, StyleSheet,
  } from 'react-native';
  import { Sheet } from '@/components/Sheet';
  import { EntryCard } from '@/components/EntryCard';
  import { C } from '@/constants/theme';
  import { useTheme } from '@/hooks/use-theme';
  import { useCategoryEntries } from '@/hooks/use-category-entries';
  import type { Category } from '@/db/schema';

  interface Props {
    open: boolean;
    onClose: () => void;
    catId: string | null;
    range: 'today' | 'week' | 'month';
    CAT: Record<string, Category>;
  }

  export function CategoryDetailSheet({ open, onClose, catId, range, CAT }: Props) {
    const theme = useTheme();
    const { groups, loading } = useCategoryEntries(catId, range);

    if (!catId) return null;

    const cat = CAT[catId];
    const totalEntries = groups.reduce((sum, g) => sum + g.entries.length, 0);
    const rangeLabel = range === 'today' ? 'Today' : range === 'week' ? 'This Week' : 'This Month';

    return (
      <Sheet open={open} onClose={onClose} maxH={640}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {cat && <View style={[styles.catDot, { backgroundColor: cat.color }]} />}
              <Text style={styles.catName} numberOfLines={1}>{cat?.name ?? 'Category'}</Text>
            </View>
            <Text style={styles.meta}>
              {loading ? '…' : `${totalEntries} entr${totalEntries === 1 ? 'y' : 'ies'}`} · {rangeLabel}
            </Text>
          </View>

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={theme.accent} />
            </View>
          ) : groups.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>{cat?.icon ?? '📭'}</Text>
              <Text style={styles.emptyText}>No entries for this period</Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
            >
              {groups.map((group) => (
                <View key={group.date}>
                  {range !== 'today' && (
                    <Text style={styles.dateHeader}>{group.label}</Text>
                  )}
                  <View style={styles.dayEntries}>
                    {group.entries.map((entry) => (
                      <EntryCard key={entry.id} entry={entry} />
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Sheet>
    );
  }

  const styles = StyleSheet.create({
    container: { paddingHorizontal: 20, paddingBottom: 24 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 4,
    },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
    catDot: { width: 10, height: 10, borderRadius: 3, flexShrink: 0 },
    catName: { fontSize: 18, fontWeight: '700', color: C.onSurface, flexShrink: 1 },
    meta: { fontSize: 12, color: C.onVar, fontWeight: '600', marginLeft: 8 },
    center: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 10 },
    emptyIcon: { fontSize: 28 },
    emptyText: { fontSize: 14, color: C.onVar, fontWeight: '600' },
    listContent: { gap: 16, paddingTop: 16 },
    dateHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: C.onFaint,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
    },
    dayEntries: { gap: 8 },
  });
  ```

- [ ] **Step 2: Verify lint passes**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

  Expected: 0 errors.

---

### Task 7: Wire CategoryDetailSheet into StatsScreen

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx`

- [ ] **Step 1: Add `CategoryDetailSheet` import at the top of `StatsScreen.tsx`**

  Add after the existing `import { Sheet } from "@/components/Sheet";` line:

  ```ts
  import { CategoryDetailSheet } from "./CategoryDetailSheet";
  ```

- [ ] **Step 2: Add `selectedCatId` state inside `StatsScreen`**

  After the existing `const [filterOpen, setFilterOpen] = useState(false);` line, add:

  ```ts
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  ```

- [ ] **Step 3: Change table data rows from `View` to `Pressable`**

  Find and replace the `{displayData.map((d, i) => (` block. Change the outer `<View>` wrapper on each row to a `<Pressable>` with an `onPress` handler:

  Replace:
  ```tsx
  {displayData.map((d, i) => (
    <View
      key={d.cat}
      style={[
        styles.tableRow,
        {
          backgroundColor:
            i % 2 ? "transparent" : "rgba(255,255,255,0.025)",
        },
      ]}
    >
  ```

  With:
  ```tsx
  {displayData.map((d, i) => (
    <Pressable
      key={d.cat}
      style={[
        styles.tableRow,
        {
          backgroundColor:
            i % 2 ? "transparent" : "rgba(255,255,255,0.025)",
        },
      ]}
      onPress={() => setSelectedCatId(d.cat)}
    >
  ```

  Also change the closing `</View>` of each row to `</Pressable>`. The row's closing tag is the one immediately before `))}`  — find and replace just that line:

  The `{d.avg.toFixed(1)}` text closes with `</Text>`, then the row closes with `</View>`. Change that row-closing `</View>` (indented 16 spaces) to `</Pressable>`. The card's outer `</View>` on the next line after `))}`  must stay as `</View>`.

- [ ] **Step 4: Add `<CategoryDetailSheet>` before `<FilterSheet>`**

  In the JSX, before the existing `<FilterSheet ... />` usage, add:

  ```tsx
  <CategoryDetailSheet
    open={selectedCatId !== null}
    onClose={() => setSelectedCatId(null)}
    catId={selectedCatId}
    range={range}
    CAT={CAT}
  />
  ```

- [ ] **Step 5: Verify lint passes with 0 errors**

  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | tail -5
  ```

- [ ] **Step 6: Manual verification**

  Start the app with `pnpm start`, open the Stats tab, and verify:
  - Tapping a category row opens the bottom sheet
  - Sheet header shows the category name + colour dot + entry count + range label
  - "This Week" and "This Month" views show date section headers ("Mon, Jun 2" etc.)
  - "Today" view shows a flat list with no date headers
  - Each entry card shows time slot, productivity dots, category chips, ratio bar (if multi-category), and note
  - Tapping the backdrop closes the sheet
  - Switching the range toggle (Today/Week/Month) while the sheet is closed, then reopening shows correct data for the new range
  - Empty state shows category icon + "No entries for this period" when no entries exist
