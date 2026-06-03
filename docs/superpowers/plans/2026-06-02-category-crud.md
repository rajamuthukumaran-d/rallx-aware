# Category CRUD — Database Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace in-memory mock categories with a persistent SQLite database (op-sqlite + Drizzle ORM), exposed app-wide through a React Context.

**Architecture:** `CategoryProvider` wraps the app root; it opens the DB, seeds 17 PRD defaults on first launch, and exposes `cats` + CRUD methods via context. A pure repository layer holds all Drizzle queries; all screens call `useCategories()` instead of importing mock `CATEGORIES`.

**Tech Stack:** `@op-engineering/op-sqlite`, `drizzle-orm`, `drizzle-kit` (dev only)

---

## Compatibility Note

Existing mock entry data (`TODAY_ENTRIES`, `WEEK_STATS`, etc.) uses string cat slugs (`'deep'`, `'meet'`). DB categories use integer ids. After this migration, category lookups in entry-display components (Donut, RatioBar, EntryCard, etc.) return `undefined` for legacy mock entries — these already handle `undefined` gracefully with null checks and fallback colors. This is expected temporary behavior until entries are migrated to DB in a future task.

---

## File Map

**New files:**
- `drizzle.config.ts` — drizzle-kit schema config
- `src/db/schema.ts` — Drizzle table definition + inferred types
- `src/db/client.ts` — op-sqlite connection + table init + Drizzle singleton
- `src/db/seeds.ts` — 17 PRD default categories
- `src/db/categoryRepository.ts` — pure async CRUD functions
- `src/db/CategoryContext.tsx` — `CategoryProvider` + `useCategories` hook

**Modified files:**
- `app.json` — add op-sqlite Expo plugin
- `src/app/_layout.tsx` — wrap app with `CategoryProvider`
- `src/data/mock-data.ts` — remove `Category` + `CATEGORIES`; update `getCatMap` type import
- `src/components/CategoryChip.tsx` — update type import + field names (`emoji`→`icon`, `label`→`name`)
- `src/components/RatioBar.tsx` — remove CATEGORIES module-level default
- `src/components/Donut.tsx` — remove CATEGORIES module-level default
- `src/components/RatioEditor.tsx` — remove CATEGORIES module-level default; update `emoji`→`icon`
- `src/features/home/EntryCard.tsx` — use `useCategories()` instead of module-level CATEGORIES
- `src/features/home/HomeScreen.tsx` — use `useCategories()`; remove CATEGORIES import
- `src/features/home/NewEntrySheet.tsx` — use `useCategories()` internally; remove `cats`/`defaultCat` props
- `src/features/stats/StatsScreen.tsx` — use `useCategories()`; update field names
- `src/features/calendar/DayDetailSheet.tsx` — use `useCategories()`
- `src/features/settings/CategoryManageSheet.tsx` — use context CRUD; remove `cats`/`setCats` props; update field names
- `src/features/settings/SettingsScreen.tsx` — use `useCategories()`; update `defaultCat` to `number | null`

---

## Tasks

---

### Task 1: Install dependencies and configure op-sqlite Expo plugin

**Files:**
- Modify: `app.json`
- Create: `drizzle.config.ts`

- [ ] **Step 1: Install packages**

```bash
pnpm add @op-engineering/op-sqlite drizzle-orm
pnpm add -D drizzle-kit
```

Expected: packages added to `package.json` and `pnpm-lock.yaml`.

- [ ] **Step 2: Add op-sqlite plugin to app.json**

In `app.json`, add `"@op-engineering/op-sqlite"` to the `plugins` array so it reads:

```json
"plugins": [
  "expo-router",
  "@op-engineering/op-sqlite",
  [
    "expo-splash-screen",
    {
      "backgroundColor": "#208AEF",
      "android": {
        "image": "./assets/images/splash-icon.png",
        "imageWidth": 76
      }
    }
  ]
]
```

- [ ] **Step 3: Create drizzle.config.ts at project root**

```ts
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
} satisfies Config;
```

- [ ] **Step 4: Rebuild dev client**

op-sqlite is a native module — a fresh build is required after adding the plugin.

```bash
pnpm expo run:android
```

(If using EAS Build for a physical device, run `eas build --profile development --platform android` instead.)

---

### Task 2: Create src/db/schema.ts

**Files:**
- Create: `src/db/schema.ts`

- [ ] **Step 1: Create the file**

```ts
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id:          integer('id').primaryKey({ autoIncrement: true }),
  name:        text('name').notNull().unique(),
  icon:        text('icon').notNull(),
  color:       text('color').notNull(),
  defaultProd: integer('default_productivity').default(3),
  isDefault:   integer('is_default').default(0),
  sortOrder:   integer('sort_order').default(0),
  createdAt:   text('created_at').notNull(),
});

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
```

---

### Task 3: Create src/db/client.ts

**Files:**
- Create: `src/db/client.ts`

- [ ] **Step 1: Create the file**

The table is created synchronously at module import time using op-sqlite's sync `execute` API. No migration runner needed for v1.

```ts
import { open } from '@op-engineering/op-sqlite';
import { drizzle } from 'drizzle-orm/op-sqlite';

const sqlite = open({ name: 'rallx.db' });

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    default_productivity INTEGER DEFAULT 3,
    is_default INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )
`);

export const db = drizzle(sqlite);
```

---

### Task 4: Create src/db/seeds.ts

**Files:**
- Create: `src/db/seeds.ts`

- [ ] **Step 1: Create the file**

```ts
import { count } from 'drizzle-orm';
import { db } from './client';
import { categories } from './schema';

const DEFAULTS = [
  { name: 'Work',           icon: '💻', color: '#5B8DEF', defaultProd: 5, isDefault: 1, sortOrder: 0  },
  { name: 'Meetings',       icon: '📅', color: '#C77DFF', defaultProd: 3, isDefault: 1, sortOrder: 1  },
  { name: 'Learning',       icon: '📚', color: '#F45B8B', defaultProd: 4, isDefault: 1, sortOrder: 2  },
  { name: 'Exercise',       icon: '🏃', color: '#52C77A', defaultProd: 4, isDefault: 1, sortOrder: 3  },
  { name: 'Administration', icon: '📧', color: '#F2A65A', defaultProd: 2, isDefault: 1, sortOrder: 4  },
  { name: 'Break',          icon: '☕', color: '#9AA0AA', defaultProd: 2, isDefault: 1, sortOrder: 5  },
  { name: 'Movies',         icon: '🍿', color: '#E8B84B', defaultProd: 1, isDefault: 1, sortOrder: 6  },
  { name: 'Series',         icon: '🎬', color: '#FF8A65', defaultProd: 1, isDefault: 1, sortOrder: 7  },
  { name: 'Chores',         icon: '🏠', color: '#7C9EFF', defaultProd: 3, isDefault: 1, sortOrder: 8  },
  { name: 'Gaming',         icon: '🎮', color: '#3DD6C4', defaultProd: 1, isDefault: 1, sortOrder: 9  },
  { name: 'Short videos',   icon: '📱', color: '#F45B8B', defaultProd: 1, isDefault: 1, sortOrder: 10 },
  { name: 'Youtube',        icon: '📺', color: '#FF8A65', defaultProd: 1, isDefault: 1, sortOrder: 11 },
  { name: 'Cooking',        icon: '🍳', color: '#F2A65A', defaultProd: 3, isDefault: 1, sortOrder: 12 },
  { name: 'Social',         icon: '💬', color: '#C77DFF', defaultProd: 3, isDefault: 1, sortOrder: 13 },
  { name: 'Sports',         icon: '⚽', color: '#52C77A', defaultProd: 4, isDefault: 1, sortOrder: 14 },
  { name: 'Grooming',       icon: '🚿', color: '#7C9EFF', defaultProd: 3, isDefault: 1, sortOrder: 15 },
  { name: 'Travel',         icon: '🚗', color: '#E8B84B', defaultProd: 3, isDefault: 1, sortOrder: 16 },
];

export async function seedDefaults(): Promise<void> {
  const [row] = await db.select({ count: count() }).from(categories);
  if ((row?.count ?? 0) > 0) return;

  const now = new Date().toISOString();
  await db.insert(categories).values(DEFAULTS.map((d) => ({ ...d, createdAt: now })));
}
```

---

### Task 5: Create src/db/categoryRepository.ts

**Files:**
- Create: `src/db/categoryRepository.ts`

- [ ] **Step 1: Create the file**

```ts
import { asc, eq } from 'drizzle-orm';
import { db } from './client';
import { categories } from './schema';

export type { Category, NewCategory } from './schema';

export async function getAll() {
  return db.select().from(categories).orderBy(asc(categories.sortOrder));
}

export async function insert(data: {
  name: string;
  icon: string;
  color: string;
  defaultProd?: number;
  isDefault?: number;
  sortOrder?: number;
}) {
  const now = new Date().toISOString();
  const rows = await db
    .insert(categories)
    .values({ ...data, createdAt: now })
    .returning();
  return rows[0];
}

export async function update(
  id: number,
  data: Partial<{ name: string; icon: string; color: string; defaultProd: number; sortOrder: number }>
) {
  await db.update(categories).set(data).where(eq(categories.id, id));
}

export async function remove(id: number) {
  await db.delete(categories).where(eq(categories.id, id));
}

export async function reorder(orderedIds: number[]) {
  await Promise.all(
    orderedIds.map((id, i) =>
      db.update(categories).set({ sortOrder: i }).where(eq(categories.id, id))
    )
  );
}
```

---

### Task 6: Create src/db/CategoryContext.tsx

**Files:**
- Create: `src/db/CategoryContext.tsx`

- [ ] **Step 1: Create the file**

```tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { seedDefaults } from './seeds';
import * as repo from './categoryRepository';
import type { Category } from './schema';

interface CategoryContextValue {
  cats: Category[];
  addCat: (data: { name: string; icon: string; color: string; defaultProd?: number }) => Promise<void>;
  updateCat: (id: number, data: Partial<{ name: string; icon: string; color: string; defaultProd: number; sortOrder: number }>) => Promise<void>;
  removeCat: (id: number) => Promise<void>;
  reorder: (orderedIds: number[]) => Promise<void>;
}

const CategoryContext = createContext<CategoryContextValue | null>(null);

export function CategoryProvider({ children }: { children: React.ReactNode }) {
  const [cats, setCats] = useState<Category[]>([]);

  useEffect(() => {
    (async () => {
      await seedDefaults();
      setCats(await repo.getAll());
    })();
  }, []);

  const addCat: CategoryContextValue['addCat'] = async (data) => {
    const newCat = await repo.insert({ ...data, sortOrder: cats.length });
    if (newCat) setCats((prev) => [...prev, newCat]);
  };

  const updateCat: CategoryContextValue['updateCat'] = async (id, data) => {
    await repo.update(id, data);
    setCats((prev) => prev.map((c) => (c.id === id ? { ...c, ...data } : c)));
  };

  const removeCat: CategoryContextValue['removeCat'] = async (id) => {
    await repo.remove(id);
    setCats((prev) => prev.filter((c) => c.id !== id));
  };

  const reorder: CategoryContextValue['reorder'] = async (orderedIds) => {
    await repo.reorder(orderedIds);
    setCats((prev) => {
      const map = Object.fromEntries(prev.map((c) => [c.id, c]));
      return orderedIds.map((id, i) => ({ ...map[id], sortOrder: i }));
    });
  };

  return (
    <CategoryContext.Provider value={{ cats, addCat, updateCat, removeCat, reorder }}>
      {children}
    </CategoryContext.Provider>
  );
}

export function useCategories(): CategoryContextValue {
  const ctx = useContext(CategoryContext);
  if (!ctx) throw new Error('useCategories must be used within CategoryProvider');
  return ctx;
}
```

---

### Task 7: Update src/app/_layout.tsx

**Files:**
- Modify: `src/app/_layout.tsx`

- [ ] **Step 1: Add CategoryProvider import**

Add to imports at the top of the file:
```ts
import { CategoryProvider } from '@/db/CategoryContext';
```

- [ ] **Step 2: Wrap AppShell with CategoryProvider**

In the `RootLayout` return, change:

```tsx
<ThemeContext.Provider value={theme}>
  <AppShell />
</ThemeContext.Provider>
```

To:

```tsx
<ThemeContext.Provider value={theme}>
  <CategoryProvider>
    <AppShell />
  </CategoryProvider>
</ThemeContext.Provider>
```

---

### Task 8: Update src/data/mock-data.ts

**Files:**
- Modify: `src/data/mock-data.ts`

Remove the `Category` interface (lines 1–6) and the `CATEGORIES` constant (lines 29–36). Update `getCatMap` to import `Category` from the schema.

- [ ] **Step 1: Delete the Category interface**

Remove these lines entirely:

```ts
export interface Category {
  id: string;
  emoji: string;
  label: string;
  color: string;
}
```

- [ ] **Step 2: Delete the CATEGORIES constant**

Remove these lines entirely:

```ts
export const CATEGORIES: Category[] = [
  { id: 'deep',   emoji: '💻', label: 'Deep Work',     color: '#5B8DEF' },
  { id: 'meet',   emoji: '🧑‍🤝‍🧑', label: 'Meetings',      color: '#C77DFF' },
  { id: 'email',  emoji: '📧', label: 'Email & Admin', color: '#F2A65A' },
  { id: 'review', emoji: '🔍', label: 'Code Review',   color: '#3DD6C4' },
  { id: 'learn',  emoji: '📚', label: 'Learning',      color: '#F45B8B' },
  { id: 'break',  emoji: '☕', label: 'Break',          color: '#9AA0AA' },
];
```

- [ ] **Step 3: Add schema import and update getCatMap**

Add at the very top of the file:
```ts
import type { Category } from '@/db/schema';
```

The `getCatMap` function body stays the same — only the type import changes:
```ts
export function getCatMap(cats: Category[]): Record<string, Category> {
  return Object.fromEntries(cats.map((c) => [c.id, c]));
}
```

---

### Task 9: Update src/components/CategoryChip.tsx

**Files:**
- Modify: `src/components/CategoryChip.tsx`

Field names change: `emoji` → `icon`, `label` → `name`. Import moves to `@/db/schema`.

- [ ] **Step 1: Replace the full file**

```tsx
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { Category } from '@/db/schema';

interface CategoryChipProps {
  catObj: Category;
  size?: 'sm' | 'md';
  selected?: boolean;
  onPress?: () => void;
}

export function CategoryChip({ catObj: c, size = 'md', selected, onPress }: CategoryChipProps) {
  const small = size === 'sm';
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper onPress={onPress}
      style={[styles.chip, {
        paddingVertical: small ? 5 : 7,
        paddingLeft: small ? 8 : 10,
        paddingRight: small ? 10 : 13,
        backgroundColor: selected ? c.color : c.color + '22',
        borderColor: selected ? c.color : c.color + '33',
      }]}>
      <Text style={{ fontSize: small ? 13 : 14 }}>{c.icon}</Text>
      <Text style={[styles.label, {
        fontSize: small ? 12.5 : 13.5,
        color: selected ? '#0b0c0f' : c.color,
      }]}>
        {c.name}
      </Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 999, borderWidth: 1,
  },
  label: { fontWeight: '600', letterSpacing: 0.1 },
});
```

---

### Task 10: Update shared visual components (RatioBar, Donut, RatioEditor, EntryCard)

These four components had a module-level `getCatMap(CATEGORIES)` constant. Remove it from each and default `cats` to `{}`.

**Files:**
- Modify: `src/components/RatioBar.tsx`
- Modify: `src/components/Donut.tsx`
- Modify: `src/components/RatioEditor.tsx`
- Modify: `src/features/home/EntryCard.tsx`

- [ ] **Step 1: Replace src/components/RatioBar.tsx**

```tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Activity } from '@/data/mock-data';
import type { Category } from '@/db/schema';
import { C } from '@/constants/theme';

type CatMap = Record<string, Category>;

interface RatioBarProps {
  acts: Activity[];
  cats?: CatMap;
  height?: number;
  radius?: number;
}

export function RatioBar({ acts, cats = {}, height = 22, radius = 8 }: RatioBarProps) {
  return (
    <View style={[styles.bar, { height, borderRadius: radius }]}>
      {acts.map((a, i) => {
        const c = cats[a.cat];
        return (
          <View key={i} style={[styles.segment, {
            flex: a.ratio,
            backgroundColor: c ? c.color : C.outline,
            borderTopLeftRadius: i === 0 ? radius : 0,
            borderBottomLeftRadius: i === 0 ? radius : 0,
            borderTopRightRadius: i === acts.length - 1 ? radius : 0,
            borderBottomRightRadius: i === acts.length - 1 ? radius : 0,
          }]}>
            {a.ratio >= 0.14 && (
              <Text style={styles.pct}>{Math.round(a.ratio * 100)}%</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 10.5, fontWeight: '800', color: '#0b0c0f' },
});
```

- [ ] **Step 2: Replace src/components/Donut.tsx**

```tsx
import React from 'react';
import Svg, { Circle } from 'react-native-svg';
import type { Category } from '@/db/schema';

type CatMap = Record<string, Category>;

interface DonutProps {
  data: { cat: string; hours: number }[];
  cats?: CatMap;
  size?: number;
  thickness?: number;
}

export function Donut({ data, cats = {}, size = 168, thickness = 30 }: DonutProps) {
  const total = data.reduce((s, d) => s + d.hours, 0);
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;

  const offsets: number[] = [];
  let cum = 0;
  for (const d of data) {
    offsets.push(cum);
    cum += d.hours / total;
  }

  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      {data.map((d, i) => {
        const frac = d.hours / total;
        return (
          <Circle key={i} cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke={cats[d.cat]?.color ?? '#666'}
            strokeWidth={thickness}
            strokeDasharray={`${circ * frac} ${circ * (1 - frac)}`}
            strokeDashoffset={-(circ * offsets[i])} />
        );
      })}
    </Svg>
  );
}
```

- [ ] **Step 3: Replace src/components/RatioEditor.tsx**

```tsx
/* eslint-disable react-hooks/refs */
import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { Activity } from '@/data/mock-data';
import type { Category } from '@/db/schema';
import { C } from '@/constants/theme';

type CatMap = Record<string, Category>;
const MIN = 0.06;

interface RatioEditorProps {
  acts: Activity[];
  cats?: CatMap;
  onChange: (acts: Activity[]) => void;
}

export function RatioEditor({ acts, cats = {}, onChange }: RatioEditorProps) {
  const [width, setWidth] = useState(300);
  const containerRef = useRef<View>(null);
  const containerPageX = useRef(0);
  const activeIndex = useRef(-1);
  const actsRef = useRef(acts);
  useEffect(() => { actsRef.current = acts; });
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onBegin((e) => {
      const relX = (e.absoluteX - containerPageX.current) / width;
      let cum = 0;
      for (let i = 0; i < actsRef.current.length - 1; i++) {
        cum += actsRef.current[i].ratio;
        if (Math.abs(relX - cum) < 0.1) { activeIndex.current = i; return; }
      }
      activeIndex.current = -1;
    })
    .onUpdate((e) => {
      const i = activeIndex.current;
      if (i === -1) return;
      const current = actsRef.current;
      const p = Math.min(1, Math.max(0, (e.absoluteX - containerPageX.current) / width));
      let leftCum = 0;
      for (let k = 0; k < i; k++) leftCum += current[k].ratio;
      const pairSum = current[i].ratio + current[i + 1].ratio;
      const rightCum = leftCum + pairSum;
      const np = Math.min(rightCum - MIN, Math.max(leftCum + MIN, p));
      onChangeRef.current(current.map((a, idx) =>
        idx === i ? { ...a, ratio: np - leftCum }
        : idx === i + 1 ? { ...a, ratio: rightCum - np }
        : a
      ));
    })
    .onFinalize(() => { activeIndex.current = -1; });

  const dividerPositions: number[] = [];
  let cumRatio = 0;
  for (let i = 0; i < acts.length - 1; i++) {
    cumRatio += acts[i].ratio;
    dividerPositions.push(cumRatio);
  }

  return (
    <View
      ref={containerRef}
      collapsable={false}
      style={styles.container}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        containerRef.current?.measure((_x, _y, _w, _h, pageX) => {
          containerPageX.current = pageX;
        });
      }}
    >
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill}>
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            {acts.map((a, i) => {
              const c = cats[a.cat];
              return (
                <View key={i} style={[styles.segment, {
                  flex: a.ratio, backgroundColor: c ? c.color : C.outline,
                  borderTopLeftRadius: i === 0 ? 12 : 0,
                  borderBottomLeftRadius: i === 0 ? 12 : 0,
                  borderTopRightRadius: i === acts.length - 1 ? 12 : 0,
                  borderBottomRightRadius: i === acts.length - 1 ? 12 : 0,
                }]}>
                  {a.ratio >= 0.13 && (
                    <Text style={styles.segLabel}>
                      {c ? c.icon : ''} {Math.round(a.ratio * 100)}%
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          {dividerPositions.map((pos, i) => (
            <View key={i} style={[styles.divider, { left: pos * width - 11 }]}>
              <View style={styles.dividerBar} />
            </View>
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 40, borderRadius: 12, overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  segLabel: { fontSize: 12, fontWeight: '800', color: '#0b0c0f' },
  divider: { position: 'absolute', top: 0, bottom: 0, width: 22, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dividerBar: { width: 4, height: 22, backgroundColor: '#fff', borderRadius: 999 },
});
```

- [ ] **Step 4: Update src/features/home/EntryCard.tsx**

Replace the import block and the module-level `CAT` constant:

```ts
// was:
import { Entry, CATEGORIES, getCatMap } from '@/data/mock-data';
...
const CAT = getCatMap(CATEGORIES);

// becomes:
import { Entry, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
```

Add `useCategories` call and compute `CAT` inside the component:

```tsx
export function EntryCard({ e }: { e: Entry }) {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  const m = dm(theme.density);
  ...rest of the component unchanged
```

---

### Task 11: Update src/features/home/HomeScreen.tsx

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Update import**

```ts
// was:
import { TODAY_ENTRIES, CATEGORIES } from '@/data/mock-data';

// becomes:
import { TODAY_ENTRIES } from '@/data/mock-data';
```

- [ ] **Step 2: Add useCategories hook (no longer needed for passing to NewEntrySheet — just keeping cats available if needed)**

No change needed in the component body — `CATEGORIES` was only passed to `<NewEntrySheet>` as `cats` and `defaultCat="deep"`.

- [ ] **Step 3: Remove cats and defaultCat props from NewEntrySheet**

```tsx
// was:
<NewEntrySheet
  open={!!entrySheet}
  onClose={() => setEntrySheet(null)}
  slot={entrySheet ?? ''}
  cats={CATEGORIES}
  defaultCat="deep"
/>

// becomes:
<NewEntrySheet
  open={!!entrySheet}
  onClose={() => setEntrySheet(null)}
  slot={entrySheet ?? ''}
/>
```

---

### Task 12: Update src/features/home/NewEntrySheet.tsx

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx`

Remove `cats` and `defaultCat` props. The component calls `useCategories()` directly. Category ids are integers; they are converted to string with `String(c.id)` when stored in `Activity.cat` (which stays `string` for mock-data compatibility).

- [ ] **Step 1: Replace the full file**

```tsx
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { RatioEditor } from '@/components/RatioEditor';
import { ProdSlider } from '@/components/ProdSlider';
import { Icon } from '@/components/Icon';
import { Activity, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { C } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  open: boolean;
  onClose: () => void;
  slot: string;
}

export function NewEntrySheet({ open, onClose, slot }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const defaultCatId = cats[0] ? String(cats[0].id) : '';
  const equalize = (list: Activity[]) => list.map((a) => ({ ...a, ratio: 1 / list.length }));

  const [acts, setActs] = useState<Activity[]>(
    defaultCatId ? [{ cat: defaultCatId, ratio: 1 }] : []
  );
  const [prod, setProd] = useState(4);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setActs(defaultCatId ? [{ cat: defaultCatId, ratio: 1 }] : []);
      setProd(4);
      setNote('');
    }
  }, [open, defaultCatId]);

  const toggleCat = (id: string) => {
    const idx = acts.findIndex((a) => a.cat === id);
    if (idx >= 0) {
      if (acts.length === 1) return;
      setActs(equalize(acts.filter((a) => a.cat !== id)));
    } else {
      setActs(equalize([...acts, { cat: id, ratio: 0 }]));
    }
  };

  const catMap = getCatMap(cats);
  const multi = acts.length > 1;

  return (
    <Sheet open={open} onClose={onClose} maxH={680}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.logging, { color: theme.accent }]}>LOGGING</Text>
            <Text style={styles.slot}>{slot}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Activities</Text>
            <Text style={styles.hint}>{multi ? 'Drag dividers to split' : 'Tap more than one to split'}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}
            contentContainerStyle={{ gap: 9, paddingHorizontal: 20 }}>
            {cats.map((c) => (
              <CategoryChip key={c.id} catObj={c}
                selected={acts.some((a) => a.cat === String(c.id))}
                onPress={() => toggleCat(String(c.id))} />
            ))}
          </ScrollView>
          {multi && (
            <View style={{ marginTop: 16 }}>
              <RatioEditor acts={acts} cats={catMap} onChange={setActs} />
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Productivity</Text>
            <Text style={[styles.prodNum, { color: theme.accent }]}>
              {prod}<Text style={styles.prodOf}> / 5</Text>
            </Text>
          </View>
          <ProdSlider value={prod} onChange={setProd} accent={theme.accent} />
        </View>

        <Text style={[styles.label, { marginTop: 18, marginBottom: 10 }]}>Note (optional)</Text>
        <TextInput
          value={note} onChangeText={setNote} multiline numberOfLines={3}
          placeholder="What did you work on?" placeholderTextColor={C.onFaint}
          style={[styles.textInput, { borderColor: C.outline }]}
        />

        <Pressable onPress={onClose}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.saveTxt}>Save Entry</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  logging: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.5 },
  slot: { fontSize: 21, fontWeight: '800', color: C.onSurface, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 18 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.onVar, letterSpacing: 0.2 },
  hint: { fontSize: 11.5, color: C.onFaint, fontWeight: '600' },
  chips: { marginHorizontal: -20 },
  prodNum: { fontSize: 15, fontWeight: '800' },
  prodOf: { fontSize: 13, color: C.onFaint, fontWeight: '600' },
  textInput: { backgroundColor: C.surfaceLow, borderWidth: 1, borderRadius: 16,
    padding: 13, color: C.onSurface, fontSize: 14, lineHeight: 20, textAlignVertical: 'top' },
  saveBtn: { marginTop: 18, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
```

---

### Task 13: Update src/features/stats/StatsScreen.tsx

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx`

- [ ] **Step 1: Update import**

```ts
// was:
import { WEEK_STATS, CATEGORIES, getCatMap } from '@/data/mock-data';
...
const CAT = getCatMap(CATEGORIES);   // module-level

// becomes:
import { WEEK_STATS, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
// (delete the module-level const CAT line)
```

- [ ] **Step 2: Add useCategories and compute CAT inside the component**

```tsx
export function StatsScreen() {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  const [range, setRange] = useState<'today' | 'week' | 'month'>('week');
  ...rest unchanged
```

- [ ] **Step 3: Update field names in JSX**

In the legend row and table row, replace `.emoji` → `.icon` and `.label` → `.name`:

```tsx
// was:
<Text style={styles.legendLabel} numberOfLines={1}>{CAT[d.cat]?.emoji} {CAT[d.cat]?.label}</Text>
// becomes:
<Text style={styles.legendLabel} numberOfLines={1}>{CAT[d.cat]?.icon} {CAT[d.cat]?.name}</Text>

// was:
<Text style={styles.catName} numberOfLines={1}>{CAT[d.cat]?.label}</Text>
// becomes:
<Text style={styles.catName} numberOfLines={1}>{CAT[d.cat]?.name}</Text>
```

---

### Task 14: Update src/features/calendar/DayDetailSheet.tsx

**Files:**
- Modify: `src/features/calendar/DayDetailSheet.tsx`

- [ ] **Step 1: Update import**

```ts
// was:
import { DAY_ENTRIES, CATEGORIES, getCatMap } from '@/data/mock-data';
...
const CAT = getCatMap(CATEGORIES);   // module-level

// becomes:
import { DAY_ENTRIES, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
// (delete the module-level const CAT line)
```

- [ ] **Step 2: Add useCategories and compute CAT inside the component**

```tsx
export function DayDetailSheet({ open, onClose, day, avg }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  ...rest unchanged
```

---

### Task 15: Update src/features/settings/CategoryManageSheet.tsx

**Files:**
- Modify: `src/features/settings/CategoryManageSheet.tsx`

Remove `cats`/`setCats` props. Use `useCategories()`. Update field names and id type.

- [ ] **Step 1: Replace the full file**

```tsx
import React from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { CAT_PALETTE } from '@/data/mock-data';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCategories } from '@/db/CategoryContext';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultCat: number | null;
  setDefaultCat: (id: number) => void;
}

export function CategoryManageSheet({ open, onClose, defaultCat, setDefaultCat }: Props) {
  const theme = useTheme();
  const { cats, addCat, updateCat, removeCat } = useCategories();

  const rename = (id: number, name: string) => updateCat(id, { name });

  const cycleColor = (id: number) => {
    const cur = cats.find((c) => c.id === id);
    if (!cur) return;
    const idx = CAT_PALETTE.indexOf(cur.color);
    const next = CAT_PALETTE[(idx + 1) % CAT_PALETTE.length];
    updateCat(id, { color: next });
  };

  const remove = (id: number) => {
    if (cats.length <= 1) return;
    removeCat(id);
    if (defaultCat === id) {
      const next = cats.find((c) => c.id !== id);
      if (next) setDefaultCat(next.id);
    }
  };

  const add = () => {
    addCat({
      icon: '✨',
      name: 'New Activity',
      color: CAT_PALETTE[cats.length % CAT_PALETTE.length],
      defaultProd: 3,
    });
  };

  return (
    <Sheet open={open} onClose={onClose} maxH={700}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Categories</Text>
            <Text style={styles.sub}>Tap the dot to recolor · star sets the default</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>
        <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 9 }} showsVerticalScrollIndicator={false}>
          {cats.map((c) => {
            const isDefault = c.id === defaultCat;
            return (
              <View key={c.id} style={[cardStyle(theme), styles.catRow]}>
                <Pressable onPress={() => cycleColor(c.id)}
                  style={[styles.colorDot, { backgroundColor: c.color }]} />
                <Text style={{ fontSize: 18 }}>{c.icon}</Text>
                <TextInput value={c.name} onChangeText={(v) => rename(c.id, v)}
                  style={styles.nameInput} />
                <Pressable onPress={() => setDefaultCat(c.id)}
                  style={[styles.iconBtn, { backgroundColor: isDefault ? theme.accent + '26' : 'transparent' }]}>
                  <Icon name="check" size={18} color={isDefault ? theme.accent : C.onFaint} />
                </Pressable>
                <Pressable onPress={() => remove(c.id)} style={styles.iconBtn}>
                  <Icon name="close" size={18} color={C.onFaint} />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
        <Pressable onPress={add} style={[styles.addBtn, { borderColor: C.outline }]}>
          <Icon name="plus" size={18} color={theme.accent} />
          <Text style={[styles.addTxt, { color: theme.accent }]}>Add category</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  sub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  catRow: { padding: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  colorDot: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)' },
  nameInput: { flex: 1, backgroundColor: 'transparent', color: C.onSurface, fontSize: 14.5, fontWeight: '600' },
  iconBtn: { width: 34, height: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  addBtn: { marginTop: 14, paddingVertical: 13, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addTxt: { fontSize: 14.5, fontWeight: '700' },
});
```

---

### Task 16: Update src/features/settings/SettingsScreen.tsx

**Files:**
- Modify: `src/features/settings/SettingsScreen.tsx`

- [ ] **Step 1: Update imports**

```ts
// was:
import { CATEGORIES, Category, getCatMap } from '@/data/mock-data';

// becomes:
import { useCategories } from '@/db/CategoryContext';
```

- [ ] **Step 2: Replace cats state and defaultCat state**

```tsx
// was:
const [cats, setCats] = useState<Category[]>(CATEGORIES);
const [defaultCat, setDefaultCat] = useState('deep');

// becomes:
const { cats } = useCategories();
const [defaultCat, setDefaultCat] = useState<number | null>(null);
```

- [ ] **Step 3: Replace defLabel computation**

```tsx
// was:
const catMap = getCatMap(cats);
const defLabel = catMap[defaultCat]?.label ?? '—';

// becomes:
const defLabel = cats.find((c) => c.id === defaultCat)?.name ?? cats[0]?.name ?? '—';
```

- [ ] **Step 4: Update CategoryManageSheet props**

```tsx
// was:
<CategoryManageSheet open={catSheet} onClose={() => setCatSheet(false)}
  cats={cats} setCats={setCats} defaultCat={defaultCat} setDefaultCat={setDefaultCat} />

// becomes:
<CategoryManageSheet open={catSheet} onClose={() => setCatSheet(false)}
  defaultCat={defaultCat} setDefaultCat={setDefaultCat} />
```

---

### Task 17: TypeScript compile check

**Files:** none — read-only verification

- [ ] **Step 1: Run the TypeScript compiler**

```bash
pnpm exec tsc --noEmit
```

Expected: 0 errors. If errors appear, fix the file reported. Common issues:
- `Property 'emoji' does not exist` → rename to `.icon`
- `Property 'label' does not exist` → rename to `.name`
- `Property 'CATEGORIES' does not exist` → import not yet removed
- `Type 'string' is not assignable to type 'number'` → check `defaultCat` usage in SettingsScreen/CategoryManageSheet

- [ ] **Step 2: Run ESLint**

```bash
pnpm run lint
```

Fix any errors reported.

---

### Task 18: Single git commit

- [ ] **Step 1: Stage all changed and new files**

```bash
git add \
  app.json \
  drizzle.config.ts \
  src/db/schema.ts \
  src/db/client.ts \
  src/db/seeds.ts \
  src/db/categoryRepository.ts \
  src/db/CategoryContext.tsx \
  src/app/_layout.tsx \
  src/data/mock-data.ts \
  src/components/CategoryChip.tsx \
  src/components/RatioBar.tsx \
  src/components/Donut.tsx \
  src/components/RatioEditor.tsx \
  src/features/home/EntryCard.tsx \
  src/features/home/HomeScreen.tsx \
  src/features/home/NewEntrySheet.tsx \
  src/features/stats/StatsScreen.tsx \
  src/features/calendar/DayDetailSheet.tsx \
  src/features/settings/CategoryManageSheet.tsx \
  src/features/settings/SettingsScreen.tsx \
  package.json \
  pnpm-lock.yaml
```

- [ ] **Step 2: Commit**

```bash
git commit -m "$(cat <<'EOF'
feat(db): add SQLite category persistence with op-sqlite and Drizzle ORM

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## PR

**Title:** `feat(db): SQLite category persistence with op-sqlite + Drizzle ORM`

**Description:**
```
## Summary
- Replaces in-memory mock categories with a persistent SQLite database (op-sqlite + Drizzle ORM)
- Adds `CategoryProvider` context at app root — all screens share a single live category list with no redundant DB reads
- Seeds 17 default categories from the PRD on first launch; user can add, rename, recolor, and delete them
- Full PRD schema: `id` (autoincrement), `name`, `icon`, `color`, `default_productivity`, `is_default`, `sort_order`, `created_at`

## Architecture
- `src/db/schema.ts` — Drizzle table definition + inferred `Category` / `NewCategory` types
- `src/db/client.ts` — op-sqlite singleton; `CREATE TABLE IF NOT EXISTS` runs on startup
- `src/db/categoryRepository.ts` — pure async CRUD functions (no React)
- `src/db/CategoryContext.tsx` — `CategoryProvider` + `useCategories()` hook
- All screens use `useCategories()` — mock `CATEGORIES` and old `Category` interface removed

## Notes
- Requires a custom dev build (`pnpm expo run:android`) — op-sqlite is a native module, incompatible with Expo Go
- Entry-display components (Donut, RatioBar, EntryCard) fall back gracefully to grey for existing mock entries since mock data uses legacy string cat slugs; resolves when entries are migrated to DB

## Test plan
- [ ] First launch: 17 default categories appear in Settings → Manage categories
- [ ] Add a category: appears immediately in the list
- [ ] Rename a category: updates in real time in the TextInput
- [ ] Tap the color dot: cycles through the palette
- [ ] Delete a category: removed from the list (minimum 1 enforced)
- [ ] Kill and relaunch the app: categories survive (DB persists)
- [ ] NewEntrySheet: DB categories appear as chips; tap to select; multi-select splits the ratio bar
- [ ] Star icon sets default correctly; default label updates in Settings row
```
