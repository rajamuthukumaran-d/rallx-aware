# Activities DB CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all mock entry data on the Home screen with real SQLite persistence — entries + entry_activities tables, a repository, a mutation context, a per-screen query hook, and a fully wired Home screen with create/edit/delete.

**Architecture:** Entries are stored in two tables (`entries` + `entry_activities`), following the same Repository → Context pattern as categories. Mutations live in `EntryContext` (write-only); reads use `useEntries(dateISO)` per screen. `entry_time` is stored as local ISO-8601 (no `Z` suffix) so date filtering works by simple string prefix matching.

**Tech Stack:** op-sqlite, Drizzle ORM (drizzle-orm/op-sqlite), React context, React Native

---

### Task 1: Extend schema and client

**Files:**
- Modify: `src/db/schema.ts`
- Modify: `src/db/client.ts`

- [ ] **Step 1: Replace schema.ts with extended version**

```ts
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

export const entries = sqliteTable('entries', {
  id:           integer('id').primaryKey({ autoIncrement: true }),
  note:         text('note'),
  productivity: integer('productivity').notNull(),
  entryTime:    text('entry_time').notNull(),
  source:       text('source').default('manual').notNull(),
  createdAt:    text('created_at').notNull(),
});

export const entryActivities = sqliteTable('entry_activities', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  entryId:    integer('entry_id').notNull(),
  categoryId: integer('category_id').notNull(),
  ratio:      real('ratio').notNull(),
});

export type Category     = typeof categories.$inferSelect;
export type NewCategory  = typeof categories.$inferInsert;
export type Entry        = typeof entries.$inferSelect;
export type NewEntry     = typeof entries.$inferInsert;
export type EntryActivity    = typeof entryActivities.$inferSelect;
export type NewEntryActivity = typeof entryActivities.$inferInsert;
```

- [ ] **Step 2: Replace client.ts with extended version**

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

sqlite.execute(`
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note TEXT,
    productivity INTEGER NOT NULL,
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

export const db = drizzle(sqlite);
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add src/db/schema.ts src/db/client.ts
git commit -m "feat(db): add entries and entry_activities tables"
```

---

### Task 2: Create entry repository

**Files:**
- Create: `src/db/entryRepository.ts`

- [ ] **Step 1: Create the repository file**

```ts
import { eq, inArray, like } from 'drizzle-orm';
import { db } from './client';
import { entries, entryActivities } from './schema';

export type EntryWithActivities = {
  id: number;
  note: string | null;
  productivity: number;
  entryTime: string;
  source: string;
  createdAt: string;
  activities: { id: number; categoryId: number; ratio: number }[];
};

export type NewEntryInput = {
  entryTime: string;
  note: string;
  productivity: number;
  source: string;
  activities: { categoryId: number; ratio: number }[];
};

export type UpdateEntryInput = Partial<Pick<NewEntryInput, 'note' | 'productivity' | 'activities'>>;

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
  const entryRows = await db
    .insert(entries)
    .values({
      note: data.note,
      productivity: data.productivity,
      entryTime: data.entryTime,
      source: data.source,
      createdAt: now,
    })
    .returning();
  const entryId = entryRows[0].id;
  await db.insert(entryActivities).values(
    data.activities.map((a) => ({
      entryId,
      categoryId: a.categoryId,
      ratio: a.ratio,
    }))
  );
  return (await getByEntryTime(data.entryTime))!;
}

export async function update(id: number, data: UpdateEntryInput): Promise<void> {
  const fields: Record<string, unknown> = {};
  if (data.note !== undefined) fields.note = data.note;
  if (data.productivity !== undefined) fields.productivity = data.productivity;
  if (Object.keys(fields).length > 0) {
    await db.update(entries).set(fields).where(eq(entries.id, id));
  }
  if (data.activities !== undefined) {
    await db.delete(entryActivities).where(eq(entryActivities.entryId, id));
    await db.insert(entryActivities).values(
      data.activities.map((a) => ({
        entryId: id,
        categoryId: a.categoryId,
        ratio: a.ratio,
      }))
    );
  }
}

export async function remove(id: number): Promise<void> {
  await db.delete(entryActivities).where(eq(entryActivities.entryId, id));
  await db.delete(entries).where(eq(entries.id, id));
}
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/db/entryRepository.ts
git commit -m "feat(db): add entry repository with CRUD operations"
```

---

### Task 3: Create EntryContext and wire into layout

**Files:**
- Create: `src/db/EntryContext.tsx`
- Modify: `src/app/_layout.tsx`

- [ ] **Step 1: Create EntryContext.tsx**

```tsx
import React, { createContext, useContext } from 'react';
import * as repo from './entryRepository';
import type { EntryWithActivities, NewEntryInput, UpdateEntryInput } from './entryRepository';

interface EntryMutationsValue {
  addEntry: (data: NewEntryInput) => Promise<EntryWithActivities>;
  updateEntry: (id: number, data: UpdateEntryInput) => Promise<void>;
  removeEntry: (id: number) => Promise<void>;
}

const EntryContext = createContext<EntryMutationsValue | null>(null);

export function EntryProvider({ children }: { children: React.ReactNode }) {
  const addEntry: EntryMutationsValue['addEntry'] = (data) => repo.insert(data);
  const updateEntry: EntryMutationsValue['updateEntry'] = (id, data) => repo.update(id, data);
  const removeEntry: EntryMutationsValue['removeEntry'] = (id) => repo.remove(id);

  return (
    <EntryContext.Provider value={{ addEntry, updateEntry, removeEntry }}>
      {children}
    </EntryContext.Provider>
  );
}

export function useEntryMutations(): EntryMutationsValue {
  const ctx = useContext(EntryContext);
  if (!ctx) throw new Error('useEntryMutations must be used within EntryProvider');
  return ctx;
}
```

- [ ] **Step 2: Wrap AppShell with EntryProvider in _layout.tsx**

In `src/app/_layout.tsx`, add the import at the top:
```tsx
import { EntryProvider } from '@/db/EntryContext';
```

Then in the `RootLayout` return, wrap `EntryProvider` around `CategoryProvider`:
```tsx
<GestureHandlerRootView style={{ flex: 1 }}>
  <SafeAreaProvider>
    <ThemeContext.Provider value={theme}>
      <CategoryProvider>
        <EntryProvider>
          <AppShell />
        </EntryProvider>
      </CategoryProvider>
    </ThemeContext.Provider>
  </SafeAreaProvider>
</GestureHandlerRootView>
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add src/db/EntryContext.tsx src/app/_layout.tsx
git commit -m "feat(db): add EntryContext mutation provider"
```

---

### Task 4: Create useEntries hook

**Files:**
- Create: `src/hooks/use-entries.ts`

- [ ] **Step 1: Create the hook file**

```ts
import { useState, useEffect, useCallback } from 'react';
import * as repo from '@/db/entryRepository';
import type { EntryWithActivities } from '@/db/entryRepository';

export function useEntries(dateISO: string): {
  entries: EntryWithActivities[];
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [entries, setEntries] = useState<EntryWithActivities[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await repo.getByDate(dateISO);
      setEntries(result);
    } finally {
      setLoading(false);
    }
  }, [dateISO]);

  useEffect(() => {
    load();
  }, [load]);

  return { entries, loading, refresh: load };
}
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/use-entries.ts
git commit -m "feat(hooks): add useEntries per-screen query hook"
```

---

### Task 5: Add eye/eyeOff icons to Icon component

**Files:**
- Modify: `src/components/Icon.tsx`

- [ ] **Step 1: Add eye and eyeOff to the IconName union and PATHS map**

In `src/components/Icon.tsx`, change the `IconName` type line to include two new names:
```ts
export type IconName =
  | 'home' | 'stats' | 'timer' | 'cal' | 'settings'
  | 'plus' | 'chevL' | 'chevR' | 'chevU' | 'chevD'
  | 'edit' | 'pause' | 'play' | 'restart' | 'stop'
  | 'close' | 'check' | 'up' | 'flame' | 'trash'
  | 'eye' | 'eyeOff';
```

Add two entries to the `PATHS` record (inside the `const PATHS: Record<IconName, string> = {` block, after `trash`):
```ts
  eye:    'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff: 'M9.88 9.88a3 3 0 1 0 4.24 4.24M6.5 6.5A9.87 9.87 0 0 0 1 12s4 8 11 8a9.77 9.77 0 0 0 4.5-1M10.07 4.11A9.87 9.87 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22',
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/components/Icon.tsx
git commit -m "feat(ui): add eye and eyeOff icons"
```

---

### Task 6: Update EntryCard to accept real entry data

**Files:**
- Modify: `src/features/home/EntryCard.tsx`

- [ ] **Step 1: Replace EntryCard.tsx**

```tsx
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { C, cardStyle, dm } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CategoryChip } from '@/components/CategoryChip';
import { ProdDots } from '@/components/ProdDots';
import { RatioBar } from '@/components/RatioBar';
import type { EntryWithActivities } from '@/db/entryRepository';

function formatHour(h: number): string {
  const ampm = h < 12 ? 'AM' : 'PM';
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${display}:00 ${ampm}`;
}

function slotLabel(entryTime: string): string {
  const h = parseInt(entryTime.slice(11, 13), 10);
  return `${formatHour(h)}–${formatHour(h + 1)}`;
}

interface Props {
  entry: EntryWithActivities;
  onPress?: () => void;
}

export function EntryCard({ entry, onPress }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const m = dm(theme.density);
  const CAT = getCatMap(cats);
  const multi = entry.activities.length > 1;
  const acts = entry.activities.map((a) => ({ cat: String(a.categoryId), ratio: a.ratio }));

  return (
    <Pressable style={[cardStyle(theme), { padding: m.pad, gap: 10 }]} onPress={onPress}>
      <View style={styles.row}>
        <Text style={styles.slot}>{slotLabel(entry.entryTime)}</Text>
        <ProdDots value={entry.productivity} accent={theme.accent} />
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
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar, letterSpacing: 0.2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { color: C.onSurface, lineHeight: 20 },
});
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/features/home/EntryCard.tsx
git commit -m "feat(home): update EntryCard to accept real EntryWithActivities type"
```

---

### Task 7: Update NewEntrySheet for create / edit / delete

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx`

- [ ] **Step 1: Replace NewEntrySheet.tsx**

```tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { RatioEditor } from '@/components/RatioEditor';
import { ProdSlider } from '@/components/ProdSlider';
import { Icon } from '@/components/Icon';
import type { Activity } from '@/data/mock-data';
import { getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { useEntryMutations } from '@/db/EntryContext';
import { getByEntryTime } from '@/db/entryRepository';
import type { EntryWithActivities } from '@/db/entryRepository';
import { C } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  open: boolean;
  onClose: () => void;
  entryTime: string;
  slotLabel: string;
  existingEntry?: EntryWithActivities;
  onSaved: () => Promise<void>;
}

export function NewEntrySheet({
  open,
  onClose,
  entryTime,
  slotLabel,
  existingEntry,
  onSaved,
}: Props) {
  const theme = useTheme();
  const { cats, defaultCatId } = useCategories();
  const { addEntry, updateEntry, removeEntry } = useEntryMutations();

  const isEdit = !!existingEntry;

  const buildInitActs = (): Activity[] => {
    if (existingEntry && existingEntry.activities.length > 0) {
      return existingEntry.activities.map((a) => ({
        cat: String(a.categoryId),
        ratio: a.ratio,
      }));
    }
    const fallbackId = defaultCatId ?? cats[0]?.id ?? null;
    return fallbackId !== null ? [{ cat: String(fallbackId), ratio: 1 }] : [];
  };

  const buildInitProd = (): number => {
    if (existingEntry) return existingEntry.productivity;
    const fallbackId = defaultCatId ?? cats[0]?.id ?? null;
    const cat = cats.find((c) => c.id === fallbackId);
    return cat?.defaultProd ?? 3;
  };

  const [acts, setActs] = useState<Activity[]>([]);
  const [prod, setProd] = useState(3);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setActs(buildInitActs());
      setProd(buildInitProd());
      setNote(existingEntry?.note ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entryTime]);

  const equalize = (list: Activity[]) =>
    list.map((a) => ({ ...a, ratio: 1 / list.length }));

  const toggleCat = (id: string) => {
    const idx = acts.findIndex((a) => a.cat === id);
    if (idx >= 0) {
      if (acts.length === 1) return;
      setActs(equalize(acts.filter((a) => a.cat !== id)));
    } else {
      setActs(equalize([...acts, { cat: id, ratio: 0 }]));
    }
  };

  const handleSave = async () => {
    if (acts.length === 0 || saving) return;
    setSaving(true);
    try {
      const activities = acts.map((a) => ({
        categoryId: parseInt(a.cat, 10),
        ratio: a.ratio,
      }));
      if (isEdit) {
        await updateEntry(existingEntry.id, { note, productivity: prod, activities });
      } else {
        const clash = await getByEntryTime(entryTime);
        if (clash) {
          await updateEntry(clash.id, { note, productivity: prod, activities });
        } else {
          await addEntry({
            entryTime,
            note,
            productivity: prod,
            source: 'manual',
            activities,
          });
        }
      }
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Entry', 'Remove this entry permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeEntry(existingEntry!.id);
          await onSaved();
          onClose();
        },
      },
    ]);
  };

  const catMap = getCatMap(cats);
  const multi = acts.length > 1;

  return (
    <Sheet open={open} onClose={onClose} maxH={680}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.logging, { color: theme.accent }]}>
              {isEdit ? 'EDITING' : 'LOGGING'}
            </Text>
            <Text style={styles.slot}>{slotLabel}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Activities</Text>
            <Text style={styles.hint}>
              {multi ? 'Drag dividers to split' : 'Tap more than one to split'}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chips}
            contentContainerStyle={{ gap: 9, paddingHorizontal: 20 }}
          >
            {cats.map((c) => (
              <CategoryChip
                key={c.id}
                catObj={c}
                selected={acts.some((a) => a.cat === String(c.id))}
                onPress={() => toggleCat(String(c.id))}
              />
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
              {prod}
              <Text style={styles.prodOf}> / 5</Text>
            </Text>
          </View>
          <ProdSlider value={prod} onChange={setProd} accent={theme.accent} />
        </View>

        <Text style={[styles.label, { marginTop: 18, marginBottom: 10 }]}>
          Note (optional)
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          placeholder="What did you work on?"
          placeholderTextColor={C.onFaint}
          style={[styles.textInput, { borderColor: C.outline }]}
        />

        <Pressable
          onPress={handleSave}
          style={[styles.saveBtn, { backgroundColor: saving ? C.surfaceHi : theme.accent }]}
        >
          <Text style={styles.saveTxt}>{saving ? 'Saving…' : isEdit ? 'Update Entry' : 'Save Entry'}</Text>
        </Pressable>

        {isEdit && (
          <Pressable onPress={handleDelete} style={styles.deleteBtn}>
            <Icon name="trash" size={16} color={C.error ?? '#F45B8B'} />
            <Text style={[styles.deleteTxt, { color: C.error ?? '#F45B8B' }]}>
              Delete entry
            </Text>
          </Pressable>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: 20, paddingBottom: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  logging: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.5 },
  slot: { fontSize: 21, fontWeight: '800', color: C.onSurface, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 18 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  label: { fontSize: 12.5, fontWeight: '700', color: C.onVar, letterSpacing: 0.2 },
  hint: { fontSize: 11.5, color: C.onFaint, fontWeight: '600' },
  chips: { marginHorizontal: -20 },
  prodNum: { fontSize: 15, fontWeight: '800' },
  prodOf: { fontSize: 13, color: C.onFaint, fontWeight: '600' },
  textInput: {
    backgroundColor: C.surfaceLow,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    color: C.onSurface,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  saveBtn: { marginTop: 18, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
  deleteBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  deleteTxt: { fontSize: 13.5, fontWeight: '600' },
});
```

> **Note:** `C.error` may not exist in the theme constants. If `C.error` is undefined, the fallback `'#F45B8B'` is used. Check `src/constants/theme.ts` and add `error: '#F45B8B'` to the `C` object if missing.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors. If `C.error` is not in the theme type, add `error: string` to the `C` constants definition in `src/constants/theme.ts`.

- [ ] **Step 3: Commit**

```bash
git add src/features/home/NewEntrySheet.tsx
git commit -m "feat(home): wire NewEntrySheet to real DB with create/edit/delete"
```

---

### Task 8: Update HomeScreen and clean up mock data

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`
- Modify: `src/data/mock-data.ts`

- [ ] **Step 1: Replace HomeScreen.tsx**

```tsx
import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { EntryCard } from './EntryCard';
import { NewEntrySheet } from './NewEntrySheet';
import { useEntries } from '@/hooks/use-entries';
import { C, cardStyle, dm, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { EntryWithActivities } from '@/db/entryRepository';

function localDateISO(date: Date): string {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function offsetToDateISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return localDateISO(d);
}

function generateSlots(dateISO: string): string[] {
  const today = localDateISO(new Date());
  if (dateISO > today) return [];
  const endHour = dateISO === today ? new Date().getHours() : 22;
  const slots: string[] = [];
  for (let h = 6; h <= endHour; h++) {
    slots.push(`${dateISO}T${String(h).padStart(2, '0')}:00:00`);
  }
  return slots;
}

function formatHour(h: number): string {
  const ampm = h < 12 ? 'AM' : 'PM';
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${display}:00 ${ampm}`;
}

function slotLabel(entryTime: string): string {
  const h = parseInt(entryTime.slice(11, 13), 10);
  return `${formatHour(h)}–${formatHour(h + 1)}`;
}

function currentSlotTime(): string {
  const d = new Date();
  return `${localDateISO(d)}T${String(d.getHours()).padStart(2, '0')}:00:00`;
}

interface SheetState {
  open: boolean;
  entryTime: string;
  label: string;
  existingEntry?: EntryWithActivities;
}

const CLOSED_SHEET: SheetState = { open: false, entryTime: '', label: '' };

export function HomeScreen() {
  const theme = useTheme();
  const m = dm(theme.density);
  const [dayOffset, setDayOffset] = useState(0);
  const [showEmpty, setShowEmpty] = useState(true);
  const [sheet, setSheet] = useState<SheetState>(CLOSED_SHEET);

  const dateISO = offsetToDateISO(dayOffset);
  const { entries, refresh } = useEntries(dateISO);

  const entryMap = useMemo(
    () => Object.fromEntries(entries.map((e) => [e.entryTime, e])),
    [entries]
  );

  const slots = useMemo(() => generateSlots(dateISO), [dateISO]);
  const isFuture = dateISO > localDateISO(new Date());

  const openSheet = (entryTime: string, existing?: EntryWithActivities) =>
    setSheet({ open: true, entryTime, label: slotLabel(entryTime), existingEntry: existing });

  const handleFab = () => {
    const slot = currentSlotTime();
    openSheet(slot, entryMap[slot]);
  };

  const dayLabel =
    dayOffset === 0 ? 'Today'
    : dayOffset === -1 ? 'Yesterday'
    : dayOffset === 1 ? 'Tomorrow'
    : `${dayOffset > 0 ? '+' : ''}${dayOffset}d`;

  const displayDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  })();

  const visibleSlots = showEmpty ? slots : slots.filter((s) => entryMap[s]);

  return (
    <View style={styles.container}>
      <Header title="Aware" subtitle="Daily journal" />

      <View style={styles.dateNav}>
        <Pressable onPress={() => setDayOffset((d) => d - 1)} style={styles.iconBtn}>
          <Icon name="chevL" size={22} color={C.onVar} />
        </Pressable>
        <Text style={styles.dateStr}>{displayDate}</Text>
        <Pressable
          onPress={() => setDayOffset(0)}
          style={[styles.pill, { backgroundColor: dayOffset === 0 ? theme.accent : C.surfaceHi }]}
        >
          <Text style={[styles.pillTxt, { color: dayOffset === 0 ? '#fff' : C.onVar }]}>
            {dayLabel}
          </Text>
        </Pressable>
        <Pressable onPress={() => setDayOffset((d) => d + 1)} style={styles.iconBtn}>
          <Icon name="chevR" size={22} color={C.onVar} />
        </Pressable>
        <Pressable onPress={() => setShowEmpty((v) => !v)} style={styles.iconBtn}>
          <Icon
            name={showEmpty ? 'eye' : 'eyeOff'}
            size={20}
            color={showEmpty ? theme.accent : C.onVar}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}
      >
        {isFuture ? (
          <Text style={styles.placeholder}>Nothing logged yet — come back later</Text>
        ) : visibleSlots.length === 0 ? (
          <Text style={styles.placeholder}>Nothing logged yet</Text>
        ) : (
          visibleSlots.map((slot) => {
            const entry = entryMap[slot];
            if (entry) {
              return (
                <EntryCard
                  key={slot}
                  entry={entry}
                  onPress={() => openSheet(slot, entry)}
                />
              );
            }
            return (
              <Pressable
                key={slot}
                onPress={() => openSheet(slot)}
                style={[cardStyle(theme), styles.emptySlot]}
              >
                <View style={[styles.plusCircle, { backgroundColor: C.surfaceHi }]}>
                  <Icon name="plus" size={20} color={theme.accent} />
                </View>
                <View style={{ gap: 3 }}>
                  <Text style={styles.emptyTime}>{slotLabel(slot)}</Text>
                  <Text style={styles.emptyHint}>Nothing logged yet — tap to add</Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <Pressable
        onPress={handleFab}
        style={[styles.fab, { backgroundColor: theme.accent }]}
      >
        <Icon name="plus" size={28} strokeWidth={2.4} color="#fff" />
      </Pressable>

      <NewEntrySheet
        open={sheet.open}
        onClose={() => setSheet(CLOSED_SHEET)}
        entryTime={sheet.entryTime}
        slotLabel={sheet.label}
        existingEntry={sheet.existingEntry}
        onSaved={refresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dateStr: { flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '700', color: C.onSurface },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  pillTxt: { fontSize: 12.5, fontWeight: '700' },
  scroll: { flex: 1 },
  emptySlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.outline,
    backgroundColor: 'transparent',
  },
  plusCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTime: { fontSize: 14, fontWeight: '700', color: C.onSurface },
  emptyHint: { fontSize: 13, color: C.onFaint },
  placeholder: { fontSize: 14, color: C.onFaint, textAlign: 'center', marginTop: 40 },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
});
```

- [ ] **Step 2: Remove TODAY_ENTRIES and Entry type from mock-data.ts**

In `src/data/mock-data.ts`, remove:
- The `import type { Category }` line (if only used by removed code — keep if still used by `getCatMap`)
- The `Activity` interface — keep it, it's still used by `NewEntrySheet` and `RatioEditor`
- The `Entry` interface — remove it
- The `DayEntry` interface — keep it, used by calendar mock data
- The `TODAY_ENTRIES` constant — remove it

The final `src/data/mock-data.ts` should be:

```ts
import type { Category } from '@/db/schema';

export interface Activity {
  cat: string;
  ratio: number;
}

export interface DayEntry {
  slot: string;
  prod: number;
  note: string;
  acts: Activity[];
}

export const CAT_PALETTE = [
  '#5B8DEF','#C77DFF','#F2A65A','#3DD6C4','#F45B8B','#E8B84B','#7C9EFF','#52C77A','#FF8A65',
];

export function getCatMap(cats: Category[]): Record<string, Category> {
  return Object.fromEntries(cats.map((c) => [c.id, c]));
}

export const WEEK_STATS: { cat: string; hours: number; avg: number }[] = [
  { cat: 'deep',   hours: 18.5, avg: 4.4 },
  { cat: 'meet',   hours: 7.0,  avg: 3.1 },
  { cat: 'email',  hours: 5.5,  avg: 2.6 },
  { cat: 'review', hours: 4.5,  avg: 3.9 },
  { cat: 'learn',  hours: 3.0,  avg: 4.1 },
  { cat: 'break',  hours: 6.5,  avg: 2.2 },
];

export const DAY_DATA: Record<number, number> = {
  2: 4.2, 3: 3.8, 4: 2.4, 5: 4.6, 8: 4.1, 9: 3.6, 10: 2.1, 11: 4.4, 12: 3.9,
  15: 4.7, 16: 2.6, 17: 4.0, 18: 3.5, 19: 2.3, 22: 4.5, 23: 3.7, 24: 4.2,
  25: 2.2, 26: 3.9, 29: 4.3, 30: 3.6,
};

export const CALENDAR_TODAY = 23;

export const DAY_ENTRIES: DayEntry[] = [
  { slot: '9:00–10:30 AM', prod: 5, note: 'Feature work — checkout flow.',
    acts: [{ cat: 'deep', ratio: 1 }] },
  { slot: '10:30–12:00 PM', prod: 3, note: 'Standup, then design sync.',
    acts: [{ cat: 'meet', ratio: 0.6 }, { cat: 'deep', ratio: 0.4 }] },
  { slot: '1:30–3:00 PM', prod: 4, note: 'Reviewed 3 PRs, paired on the tricky one.',
    acts: [{ cat: 'review', ratio: 0.75 }, { cat: 'email', ratio: 0.25 }] },
  { slot: '3:30–5:00 PM', prod: 4, note: 'Bug bash before the release cut.',
    acts: [{ cat: 'deep', ratio: 1 }] },
];
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add src/features/home/HomeScreen.tsx src/data/mock-data.ts
git commit -m "feat(home): wire HomeScreen to real entries DB with slot generation and show/hide toggle"
```

---

### Task 9: Update PRD

**Files:**
- Modify: `docs/PRD.md`

- [ ] **Step 1: Replace the entries table definition in § 3.2**

Find the `#### Table: \`entries\`` section in `docs/PRD.md` and replace it with:

```markdown
#### Table: `entries`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | |
| `note` | TEXT | NULLABLE | Optional free-text note, max 500 chars |
| `productivity` | INTEGER | NOT NULL | 1–5 |
| `entry_time` | TEXT | NOT NULL | Local ISO-8601 at hour boundary e.g. `2026-06-04T09:00:00` (no Z suffix) |
| `source` | TEXT | DEFAULT `"manual"` | `"manual"` \| `"notification"` \| `"pomodoro"` |
| `created_at` | TEXT | NOT NULL | Actual creation timestamp (UTC ISO-8601) |

> One entry per hour slot per day is enforced at the application level (not a DB UNIQUE constraint).

#### Table: `entry_activities`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | |
| `entry_id` | INTEGER | NOT NULL | FK → entries.id |
| `category_id` | INTEGER | NOT NULL | FK → categories.id |
| `ratio` | REAL | NOT NULL | 0.0–1.0; all activities for an entry sum to 1.0 |
```

- [ ] **Step 2: Commit**

```bash
git add docs/PRD.md
git commit -m "docs: update PRD entries schema to two-table design (entries + entry_activities)"
```

---

## Manual Testing Checklist

After all tasks complete, run `pnpm start` and test on Android:

- [ ] App launches without crash; home screen renders hour slots from 6 AM to current hour
- [ ] Tapping an empty slot opens the sheet labelled with that time slot
- [ ] Filling in a category + productivity and tapping "Save Entry" creates an entry that appears in the list
- [ ] Tapping a filled entry card opens the sheet in edit mode ("EDITING" label, pre-populated fields)
- [ ] Saving edits updates the card in the list
- [ ] Delete button in edit mode shows confirmation alert; confirming removes the entry from the list
- [ ] FAB opens sheet for the current hour; if entry already exists, opens in edit mode
- [ ] Eye toggle hides empty slots; toggling back shows them again
- [ ] Navigating to yesterday shows that day's entries (empty if none logged)
- [ ] Navigating to tomorrow shows "Nothing logged yet — come back later"
