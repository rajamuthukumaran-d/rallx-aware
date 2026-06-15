# Productivity → Rating Rename Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename every occurrence of "productivity" / "prod" / "Prod" to "rating" / "Rating" across DB schema, TypeScript types, code variables, UI labels, and component names — keeping the 1–5 scale and all logic unchanged.

**Architecture:** Pure rename across all layers — DB columns, Drizzle schema fields, TypeScript type properties, local variables, UI label strings, and component/file names. No logic changes. The SQLite `CREATE TABLE` statements in `client.ts` use `IF NOT EXISTS`, so renaming columns there requires the DB file to be deleted and recreated (acceptable in development; document this).

**Tech Stack:** Expo / React Native, Drizzle ORM + op-sqlite, TypeScript

> **Note:** No test suite is configured. Verification is done by running `pnpm run lint` after each task and checking the app in a simulator after the final task.

---

### Task 1: Rename DB schema fields in `schema.ts`

**Files:**
- Modify: `src/db/schema.ts`

- [ ] **Step 1: Edit `schema.ts`**

Replace the entire file contents with:

```ts
import { integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id:            integer('id').primaryKey({ autoIncrement: true }),
  name:          text('name').notNull().unique(),
  icon:          text('icon').notNull(),
  color:         text('color').notNull(),
  defaultRating: integer('default_rating').default(3),
  isDefault:     integer('is_default').default(0),
  sortOrder:     integer('sort_order').default(0),
  createdAt:     text('created_at').notNull(),
});

export const entries = sqliteTable('entries', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  note:      text('note'),
  rating:    integer('rating').notNull(),
  entryTime: text('entry_time').notNull(),
  source:    text('source').default('manual').notNull(),
  createdAt: text('created_at').notNull(),
});

export const entryActivities = sqliteTable('entry_activities', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  entryId:    integer('entry_id').notNull(),
  categoryId: integer('category_id').notNull(),
  ratio:      real('ratio').notNull(),
}, (t) => [
  uniqueIndex('entry_activities_entry_category_uniq').on(t.entryId, t.categoryId),
]);

export type Category         = typeof categories.$inferSelect;
export type NewCategory      = typeof categories.$inferInsert;
export type Entry            = typeof entries.$inferSelect;
export type NewEntry         = typeof entries.$inferInsert;
export type EntryActivity    = typeof entryActivities.$inferSelect;
export type NewEntryActivity = typeof entryActivities.$inferInsert;
```

- [ ] **Step 2: Verify lint passes**

```bash
pnpm run lint
```

Expected: errors only in files that still reference the old names (they will be fixed in subsequent tasks). No new errors introduced by this file itself.

- [ ] **Step 3: Commit**

```bash
git add src/db/schema.ts
git commit -m "refactor: rename productivity → rating in DB schema"
```

---

### Task 2: Rename SQL column names in `client.ts`

**Files:**
- Modify: `src/db/client.ts`

> **Important:** Because `CREATE TABLE IF NOT EXISTS` won't alter existing tables, the local SQLite DB file must be deleted so it is recreated with the new column names. On a device/emulator: uninstall the app or clear app data. On Expo Go: `npx expo start --clear`.

- [ ] **Step 1: Edit `client.ts`**

Replace the entire file contents with:

```ts
import { open } from '@op-engineering/op-sqlite';
import { drizzle } from 'drizzle-orm/op-sqlite';

export const sqlite = open({ name: 'rallx.db' });

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    default_rating INTEGER DEFAULT 3,
    is_default INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )
`);

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note TEXT,
    rating INTEGER NOT NULL,
    entry_time TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL
  )
`);

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS entry_activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    ratio REAL NOT NULL
  )
`);

sqlite.execute(`
  CREATE UNIQUE INDEX IF NOT EXISTS entry_activities_entry_category_uniq
  ON entry_activities(entry_id, category_id)
`);

export const db = drizzle(sqlite);
```

- [ ] **Step 2: Commit**

```bash
git add src/db/client.ts
git commit -m "refactor: rename productivity → rating SQL column names"
```

---

### Task 3: Rename in `entryRepository.ts`

**Files:**
- Modify: `src/db/entryRepository.ts`

- [ ] **Step 1: Edit `entryRepository.ts`**

Replace the entire file contents with:

```ts
import { eq, inArray, like } from 'drizzle-orm';
import { db, sqlite } from './client';
import { entries, entryActivities } from './schema';

export type EntryWithActivities = {
  id: number;
  note: string | null;
  rating: number;
  entryTime: string;
  source: string;
  createdAt: string;
  activities: { id: number; categoryId: number; ratio: number }[];
};

export type NewEntryInput = {
  entryTime: string;
  note: string;
  rating: number;
  source: string;
  activities: { categoryId: number; ratio: number }[];
};

export type UpdateEntryInput = Partial<Pick<NewEntryInput, 'note' | 'rating' | 'activities'>>;

export async function attachActivities(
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

export async function getByDate(dateISO: string): Promise<EntryWithActivities[]> {
  const rows = await db
    .select()
    .from(entries)
    .where(like(entries.entryTime, `${dateISO}%`));
  return attachActivities(rows);
}

export async function getByEntryTime(
  entryTime: string
): Promise<EntryWithActivities | undefined> {
  const rows = await db
    .select()
    .from(entries)
    .where(eq(entries.entryTime, entryTime));
  if (rows.length === 0) return undefined;
  const result = await attachActivities(rows);
  return result[0];
}

export async function insert(data: NewEntryInput): Promise<EntryWithActivities> {
  const now = new Date().toISOString();
  sqlite.executeSync('BEGIN');
  try {
    const entryRows = await db
      .insert(entries)
      .values({
        note: data.note,
        rating: data.rating,
        entryTime: data.entryTime,
        source: data.source,
        createdAt: now,
      })
      .returning();
    if (data.activities.length === 0) {
      throw new Error("An entry must have at least one activity");
    }
    await db.insert(entryActivities).values(
      data.activities.map((a) => ({
        entryId: entryRows[0].id,
        categoryId: a.categoryId,
        ratio: a.ratio,
      }))
    );
    sqlite.executeSync('COMMIT');
  } catch (e) {
    sqlite.executeSync('ROLLBACK');
    throw e;
  }
  return (await getByEntryTime(data.entryTime))!;
}

export async function update(id: number, data: UpdateEntryInput): Promise<void> {
  sqlite.executeSync('BEGIN');
  try {
    const fields: Record<string, unknown> = {};
    if (data.note !== undefined) fields.note = data.note;
    if (data.rating !== undefined) fields.rating = data.rating;
    if (Object.keys(fields).length > 0) {
      await db.update(entries).set(fields).where(eq(entries.id, id));
    }
    if (data.activities !== undefined) {
      if (data.activities.length === 0) {
        throw new Error("An entry must have at least one activity");
      }
      await db.delete(entryActivities).where(eq(entryActivities.entryId, id));
      await db.insert(entryActivities).values(
        data.activities.map((a) => ({
          entryId: id,
          categoryId: a.categoryId,
          ratio: a.ratio,
        }))
      );
    }
    sqlite.executeSync('COMMIT');
  } catch (e) {
    sqlite.executeSync('ROLLBACK');
    throw e;
  }
}

export async function remove(id: number): Promise<void> {
  await db.delete(entryActivities).where(eq(entryActivities.entryId, id));
  await db.delete(entries).where(eq(entries.id, id));
}
```

- [ ] **Step 2: Commit**

```bash
git add src/db/entryRepository.ts
git commit -m "refactor: rename productivity → rating in entryRepository"
```

---

### Task 4: Rename in `statsRepository.ts`

**Files:**
- Modify: `src/db/statsRepository.ts`

- [ ] **Step 1: Edit `statsRepository.ts`**

Replace the entire file contents with:

```ts
import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { db } from './client';
import { entries, entryActivities } from './schema';
import { attachActivities, type EntryWithActivities } from './entryRepository';

export type StatRow = { categoryId: number; hours: number; avgRating: number };

export async function getAvgRatingByRange(start: string, end: string): Promise<number | null> {
  const result = await db
    .select({ avg: sql<number | null>`AVG(${entries.rating})` })
    .from(entries)
    .where(and(gte(entries.entryTime, start), lt(entries.entryTime, end)));
  const raw = result[0]?.avg;
  return raw == null ? null : Number(raw);
}

export async function getStatsByRange(start: string, end: string): Promise<StatRow[]> {
  const rows = await db
    .select({
      categoryId: entryActivities.categoryId,
      hours: sql<number>`COALESCE(SUM(${entryActivities.ratio}), 0)`,
      avgRating: sql<number>`COALESCE(AVG(${entries.rating}), 0)`,
    })
    .from(entries)
    .innerJoin(entryActivities, eq(entryActivities.entryId, entries.id))
    .where(and(gte(entries.entryTime, start), lt(entries.entryTime, end)))
    .groupBy(entryActivities.categoryId)
    .orderBy(sql`SUM(${entryActivities.ratio}) DESC`);
  return rows.map((r) => ({
    categoryId: r.categoryId,
    hours: Number(r.hours),
    avgRating: Number(r.avgRating),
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

- [ ] **Step 2: Commit**

```bash
git add src/db/statsRepository.ts
git commit -m "refactor: rename avgProd → avgRating, getAvgProdByRange → getAvgRatingByRange in statsRepository"
```

---

### Task 5: Rename in `categoryRepository.ts` and `seeds.ts`

**Files:**
- Modify: `src/db/categoryRepository.ts`
- Modify: `src/db/seeds.ts`

- [ ] **Step 1: Edit `categoryRepository.ts` — rename `defaultProd` → `defaultRating`**

Apply these two edits:

In `insert` function signature, change:
```ts
  defaultProd?: number;
```
to:
```ts
  defaultRating?: number;
```

In `update` function signature, change:
```ts
  data: Partial<{ name: string; icon: string; color: string; defaultProd: number; sortOrder: number }>
```
to:
```ts
  data: Partial<{ name: string; icon: string; color: string; defaultRating: number; sortOrder: number }>
```

- [ ] **Step 2: Edit `seeds.ts` — rename all `defaultProd` → `defaultRating`**

Replace every occurrence of `defaultProd:` with `defaultRating:` in `src/db/seeds.ts`. The file has 17 seed rows — all follow the same pattern. Example of one row before/after:

Before:
```ts
  { name: 'Work', icon: '💻', color: '#5B8DEF', defaultProd: 5, isDefault: 1, sortOrder: 0 },
```
After:
```ts
  { name: 'Work', icon: '💻', color: '#5B8DEF', defaultRating: 5, isDefault: 1, sortOrder: 0 },
```

- [ ] **Step 3: Commit**

```bash
git add src/db/categoryRepository.ts src/db/seeds.ts
git commit -m "refactor: rename defaultProd → defaultRating in categoryRepository and seeds"
```

---

### Task 6: Rename in `CategoryContext.tsx`

**Files:**
- Modify: `src/db/CategoryContext.tsx`

- [ ] **Step 1: Edit `CategoryContext.tsx` — rename `defaultProd` → `defaultRating`**

Change:
```ts
  addCat: (data: { name: string; icon: string; color: string; defaultProd?: number }) => Promise<void>;
  updateCat: (id: number, data: Partial<{ name: string; icon: string; color: string; defaultProd: number; sortOrder: number }>) => Promise<void>;
```
to:
```ts
  addCat: (data: { name: string; icon: string; color: string; defaultRating?: number }) => Promise<void>;
  updateCat: (id: number, data: Partial<{ name: string; icon: string; color: string; defaultRating: number; sortOrder: number }>) => Promise<void>;
```

- [ ] **Step 2: Commit**

```bash
git add src/db/CategoryContext.tsx
git commit -m "refactor: rename defaultProd → defaultRating in CategoryContext"
```

---

### Task 7: Rename `ProdDots.tsx` → `RatingDots.tsx`

**Files:**
- Create: `src/components/RatingDots.tsx`
- Delete: `src/components/ProdDots.tsx`

- [ ] **Step 1: Create `src/components/RatingDots.tsx`**

```tsx
import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
import React from 'react';
import { View, StyleSheet } from 'react-native';

interface RatingDotsProps { value: number; accent: string; size?: number; }

export function RatingDots({ value, accent, size = 8 }: RatingDotsProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[styles.dot, { width: size, height: size, borderRadius: size / 2,
          backgroundColor: n <= value ? accent : theme.colors.surfaceHi2 }]} />
      ))}
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: {},
});
```

- [ ] **Step 2: Delete old file**

```bash
git rm src/components/ProdDots.tsx
```

- [ ] **Step 3: Commit**

```bash
git add src/components/RatingDots.tsx
git commit -m "refactor: rename ProdDots → RatingDots"
```

---

### Task 8: Rename `ProdSlider.tsx` → `RatingSlider.tsx`

**Files:**
- Create: `src/components/RatingSlider.tsx`
- Delete: `src/components/ProdSlider.tsx`

- [ ] **Step 1: Create `src/components/RatingSlider.tsx`**

```tsx
import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
/* eslint-disable react-hooks/refs */
import React, { useRef, useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';

interface RatingSliderProps { value: number; onChange: (v: number) => void; accent: string; }

export function RatingSlider({ value, onChange, accent }: RatingSliderProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [width, setWidth] = useState(300);
  const containerPageX = useRef(0);
  const containerRef = useRef<View>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onBegin((e) => {
      containerRef.current?.measure((_x, _y, _w, _h, pageX) => {
        containerPageX.current = pageX;
      });
      const p = Math.min(1, Math.max(0, (e.absoluteX - containerPageX.current) / width));
      onChangeRef.current(Math.round(p * 4) + 1);
    })
    .onUpdate((e) => {
      const p = Math.min(1, Math.max(0, (e.absoluteX - containerPageX.current) / width));
      onChangeRef.current(Math.round(p * 4) + 1);
    });

  const pct = (value - 1) / 4;

  return (
    <View ref={containerRef} collapsable={false} style={styles.container}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        containerRef.current?.measure((_x, _y, _w, _h, pageX) => {
          containerPageX.current = pageX;
        });
      }}>
      <GestureDetector gesture={pan}>
        <View style={styles.touch}>
          <View style={styles.track} />
          <View style={[styles.fill, { width: `${pct * 100}%` as any, backgroundColor: accent }]} />
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={[styles.tick, {
              left: `${(n - 1) / 4 * 100}%` as any,
              backgroundColor: n <= value ? '#0b0c0f' : theme.colors.onFaint,
            }]} />
          ))}
          <View style={[styles.thumb, {
            left: `${pct * 100}%` as any,
            backgroundColor: accent,
            borderColor: '#0e1014',
          }]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { marginTop: 8 },
  touch: { height: 40, justifyContent: 'center', position: 'relative' },
  track: { position: 'absolute', top: '50%', left: 0, right: 0, height: 6,
    marginTop: -3, backgroundColor: C.surfaceHi, borderRadius: 999 },
  fill: { position: 'absolute', top: '50%', left: 0, height: 6,
    marginTop: -3, borderRadius: 999 },
  tick: { position: 'absolute', width: 5, height: 5, borderRadius: 999,
    top: '50%', marginTop: -2.5, marginLeft: -2.5 },
  thumb: { position: 'absolute', width: 26, height: 26, borderRadius: 999,
    top: '50%', marginTop: -13, marginLeft: -13, borderWidth: 3,
    shadowColor: '#000', shadowOpacity: 0.4, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
});
```

- [ ] **Step 2: Delete old file**

```bash
git rm src/components/ProdSlider.tsx
```

- [ ] **Step 3: Commit**

```bash
git add src/components/RatingSlider.tsx
git commit -m "refactor: rename ProdSlider → RatingSlider"
```

---

### Task 9: Rename in `use-stats.ts`

**Files:**
- Modify: `src/hooks/use-stats.ts`

- [ ] **Step 1: Edit `use-stats.ts`**

Replace the entire file contents with:

```ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { getStatsByRange, getAvgRatingByRange } from '@/db/statsRepository';
import { useCategories } from '@/db/CategoryContext';
import { getRangeBounds } from '@/utils/range-bounds';
import { usePreference } from '@/hooks/use-preference';

export type StatsResult = {
  donutData:    { cat: string; hours: number }[];
  tableData:    { cat: string; hours: number; avg: number }[];
  totalHours:   number;
  avgRating:    number;
  prevAvgRating: number | null;
  topCat:       { categoryId: number } | null;
  loading:      boolean;
};

const EMPTY: Omit<StatsResult, 'loading'> = {
  donutData: [],
  tableData: [],
  totalHours: 0,
  avgRating: 0,
  prevAvgRating: null,
  topCat: null,
};

export function useStats(range: 'today' | 'week' | 'month'): StatsResult {
  const { cats } = useCategories();
  const { prefs } = usePreference(['theme_weekStart']);
  const weekStart = (prefs['theme_weekStart'] as 'Monday' | 'Sunday') || 'Monday';
  const [data, setData] = useState<Omit<StatsResult, 'loading'>>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      setRefreshKey((k) => k + 1);
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setData(EMPTY);
      setLoading(true);
      try {
        const [start, end, prevStart, prevEnd] = getRangeBounds(range, weekStart);
        const [rows, avgRatingValue, prevAvgRatingValue] = await Promise.all([
          getStatsByRange(start, end),
          getAvgRatingByRange(start, end),
          getAvgRatingByRange(prevStart, prevEnd),
        ]);
        if (cancelled) return;

        const totalHours = rows.reduce((s, r) => s + r.hours, 0);

        const tableData = rows.map((r) => ({
          cat: String(r.categoryId),
          hours: r.hours,
          avg: r.avgRating,
        }));

        tableData.sort((a, b) => b.hours - a.hours);

        const donutData = rows.map((r) => ({ cat: String(r.categoryId), hours: r.hours }));

        setData({
          donutData,
          tableData,
          totalHours,
          avgRating: avgRatingValue ?? 0,
          prevAvgRating: prevAvgRatingValue,
          topCat: rows.length > 0 ? { categoryId: rows[0].categoryId } : null,
        });
      } catch (e) {
        if (!cancelled) {
          console.error('[useStats] failed to load stats:', e);
          setData(EMPTY);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [range, refreshKey, cats, weekStart]);

  return { ...data, loading };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/use-stats.ts
git commit -m "refactor: rename avgProd → avgRating in use-stats"
```

---

### Task 10: Rename in `use-calendar.ts`

**Files:**
- Modify: `src/hooks/use-calendar.ts`

- [ ] **Step 1: Edit line 56 in `use-calendar.ts`**

Change:
```ts
    const sum = dayEntries.reduce((acc, curr) => acc + curr.productivity, 0);
```
to:
```ts
    const sum = dayEntries.reduce((acc, curr) => acc + curr.rating, 0);
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/use-calendar.ts
git commit -m "refactor: rename curr.productivity → curr.rating in use-calendar"
```

---

### Task 11: Rename in `EntryCard.tsx`

**Files:**
- Modify: `src/components/EntryCard.tsx`

- [ ] **Step 1: Update import**

Change:
```ts
import { ProdDots } from '@/components/ProdDots';
```
to:
```ts
import { RatingDots } from '@/components/RatingDots';
```

- [ ] **Step 2: Update usage**

Change:
```tsx
<ProdDots value={entry.productivity} accent={theme.accent} />
```
to:
```tsx
<RatingDots value={entry.rating} accent={theme.accent} />
```

- [ ] **Step 3: Commit**

```bash
git add src/components/EntryCard.tsx
git commit -m "refactor: update EntryCard to use RatingDots and entry.rating"
```

---

### Task 12: Rename in `NewEntrySheet.tsx`

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx`

- [ ] **Step 1: Update import**

Change:
```ts
import { ProdSlider } from "@/components/ProdSlider";
```
to:
```ts
import { RatingSlider } from "@/components/RatingSlider";
```

- [ ] **Step 2: Rename `buildInitProd` → `buildInitRating`, update its parameter and body**

Change:
```ts
function buildInitProd(
  existing: EntryWithActivities | undefined,
  cats: { id: number; defaultProd?: number | null }[],
  defId: number | null,
): number {
  if (existing) return existing.productivity;
  const cat = cats.find((c) => c.id === defId);
  return cat?.defaultProd ?? 3;
}
```
to:
```ts
function buildInitRating(
  existing: EntryWithActivities | undefined,
  cats: { id: number; defaultRating?: number | null }[],
  defId: number | null,
): number {
  if (existing) return existing.rating;
  const cat = cats.find((c) => c.id === defId);
  return cat?.defaultRating ?? 3;
}
```

- [ ] **Step 3: Rename state field and accessors**

Change:
```ts
  const [form, setForm] = useState({
    acts: [] as Activity[],
    prod: 3,
    note: "",
  });
  const acts = form.acts;
  const prod = form.prod;
  const note = form.note;
  const setActs = (acts: Activity[]) => setForm((f) => ({ ...f, acts }));
  const setProd = (prod: number) => setForm((f) => ({ ...f, prod }));
  const setNote = (note: string) => setForm((f) => ({ ...f, note }));
```
to:
```ts
  const [form, setForm] = useState({
    acts: [] as Activity[],
    rating: 3,
    note: "",
  });
  const acts = form.acts;
  const rating = form.rating;
  const note = form.note;
  const setActs = (acts: Activity[]) => setForm((f) => ({ ...f, acts }));
  const setRating = (rating: number) => setForm((f) => ({ ...f, rating }));
  const setNote = (note: string) => setForm((f) => ({ ...f, note }));
```

- [ ] **Step 4: Update the `setForm` call that initialises on open**

Change:
```ts
      setForm({
        acts: buildInitActs(existing, defaultCatId),
        prod: buildInitProd(existing, cats, defaultCatId),
        note: existing?.note ?? "",
      });
```
to:
```ts
      setForm({
        acts: buildInitActs(existing, defaultCatId),
        rating: buildInitRating(existing, cats, defaultCatId),
        note: existing?.note ?? "",
      });
```

- [ ] **Step 5: Update all `productivity: prod` → `rating: rating` in `handleSave`**

Change every occurrence of `productivity: prod` to `rating: rating` (there are 4 occurrences inside `handleSave`).

- [ ] **Step 6: Update UI label and slider**

Change:
```tsx
            <Text style={styles.label}>Productivity</Text>
            <Text style={[styles.prodNum, { color: theme.accent }]}>
              {prod}
```
to:
```tsx
            <Text style={styles.label}>Rating</Text>
            <Text style={[styles.prodNum, { color: theme.accent }]}>
              {rating}
```

Change:
```tsx
          <ProdSlider value={prod} onChange={setProd} accent={theme.accent} />
```
to:
```tsx
          <RatingSlider value={rating} onChange={setRating} accent={theme.accent} />
```

- [ ] **Step 7: Commit**

```bash
git add src/features/home/NewEntrySheet.tsx
git commit -m "refactor: rename productivity/prod → rating in NewEntrySheet"
```

---

### Task 13: Rename in `DayDetailSheet.tsx`

**Files:**
- Modify: `src/features/calendar/DayDetailSheet.tsx`

- [ ] **Step 1: Update import**

Change:
```ts
import { ProdDots } from '@/components/ProdDots';
```
to:
```ts
import { RatingDots } from '@/components/RatingDots';
```

- [ ] **Step 2: Update usage**

Change:
```tsx
<ProdDots value={e.productivity} accent={theme.accent} size={7} />
```
to:
```tsx
<RatingDots value={e.rating} accent={theme.accent} size={7} />
```

- [ ] **Step 3: Commit**

```bash
git add src/features/calendar/DayDetailSheet.tsx
git commit -m "refactor: update DayDetailSheet to use RatingDots and e.rating"
```

---

### Task 14: Rename in `StatsScreen.tsx`

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx`

- [ ] **Step 1: Update destructured names from `useStats`**

Change:
```ts
  const {
    donutData,
    tableData,
    totalHours,
    avgProd,
    prevAvgProd,
    topCat,
    loading,
  } = useStats(range);

  const delta = prevAvgProd !== null ? avgProd - prevAvgProd : null;
```
to:
```ts
  const {
    donutData,
    tableData,
    totalHours,
    avgRating,
    prevAvgRating,
    topCat,
    loading,
  } = useStats(range);

  const delta = prevAvgRating !== null ? avgRating - prevAvgRating : null;
```

- [ ] **Step 2: Update render references**

Change:
```tsx
                <Text style={styles.bigNum}>{avgProd.toFixed(1)}</Text>
```
to:
```tsx
                <Text style={styles.bigNum}>{avgRating.toFixed(1)}</Text>
```

- [ ] **Step 3: Update UI label (×2)**

Change both occurrences of:
```tsx
Avg. Productivity
```
to:
```tsx
Avg. Rating
```

- [ ] **Step 4: Commit**

```bash
git add src/features/stats/StatsScreen.tsx
git commit -m "refactor: rename avgProd → avgRating and update labels in StatsScreen"
```

---

### Task 15: Rename in `CategoryManageSheet.tsx`

**Files:**
- Modify: `src/features/settings/CategoryManageSheet.tsx`

- [ ] **Step 1: Update `defaultProd: 3` → `defaultRating: 3`**

Find line 97 which contains `defaultProd: 3,` and change it to `defaultRating: 3,`.

- [ ] **Step 2: Commit**

```bash
git add src/features/settings/CategoryManageSheet.tsx
git commit -m "refactor: rename defaultProd → defaultRating in CategoryManageSheet"
```

---

### Task 16: Final lint check and DB reset note

- [ ] **Step 1: Run lint across entire project**

```bash
pnpm run lint
```

Expected: zero errors (all `productivity`, `prod`, `ProdDots`, `ProdSlider`, `defaultProd` references resolved).

- [ ] **Step 2: Reset local DB**

Because `client.ts` uses `CREATE TABLE IF NOT EXISTS`, the existing `rallx.db` still has the old column names. Clear it by uninstalling the app on the emulator/device, or running:

```bash
npx expo start --clear
```

Then reinstall/reopen so the DB is created fresh with `rating` / `default_rating` columns.

- [ ] **Step 3: Final commit**

```bash
git commit --allow-empty -m "refactor: complete productivity → rating rename across all layers"
```
