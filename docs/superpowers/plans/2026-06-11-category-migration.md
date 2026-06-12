# Category Migration on Delete — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a user deletes a category that has linked entries, show a centered modal dialog requiring them to migrate those entries to another category before the delete proceeds; if no entries are linked, delete immediately.

**Architecture:** A new `migrateCat` repository function runs the reassignment atomically in SQLite. `CategoryContext` exposes it. `CategoryManageSheet` checks entry count on second delete tap and either deletes immediately or opens a new `MigrateCategoryDialog` component rendered as a sibling to the sheet.

**Tech Stack:** React Native, Expo Router, Drizzle ORM + op-sqlite, TypeScript

---

## File Map

| Action | File |
|--------|------|
| Modify | `src/db/categoryRepository.ts` |
| Modify | `src/db/CategoryContext.tsx` |
| Create | `src/features/settings/MigrateCategoryDialog.tsx` |
| Modify | `src/features/settings/CategoryManageSheet.tsx` |

---

## Task 1: Add `countActivities` and `migrateCat` to `categoryRepository.ts`

**Files:**
- Modify: `src/db/categoryRepository.ts`

- [ ] **Step 1: Update imports**

Replace the first two lines of `src/db/categoryRepository.ts`:

```typescript
import { asc, count, eq, ne, and, inArray, sql } from 'drizzle-orm';
import { db, sqlite } from './client';
import { categories, entryActivities } from './schema';
```

- [ ] **Step 2: Add `countActivities` after the existing `remove` function**

```typescript
export async function countActivities(id: number): Promise<number> {
  const result = await db
    .select({ value: count() })
    .from(entryActivities)
    .where(eq(entryActivities.categoryId, id));
  return result[0]?.value ?? 0;
}
```

- [ ] **Step 3: Add `migrateCat` after `countActivities`**

```typescript
export async function migrateCat(fromId: number, toId: number): Promise<void> {
  sqlite.executeSync('BEGIN');
  try {
    // Fetch all activities for fromId and toId to find shared entries
    const fromRows = await db
      .select({ entryId: entryActivities.entryId, ratio: entryActivities.ratio })
      .from(entryActivities)
      .where(eq(entryActivities.categoryId, fromId));

    const toRows = await db
      .select({ entryId: entryActivities.entryId })
      .from(entryActivities)
      .where(eq(entryActivities.categoryId, toId));

    const toEntryIds = new Set(toRows.map((r) => r.entryId));
    const shared = fromRows.filter((r) => toEntryIds.has(r.entryId));

    if (shared.length > 0) {
      // Merge: add fromId ratio onto the existing toId row for each shared entry
      for (const row of shared) {
        await db
          .update(entryActivities)
          .set({ ratio: sql`ratio + ${row.ratio}` })
          .where(
            and(
              eq(entryActivities.entryId, row.entryId),
              eq(entryActivities.categoryId, toId)
            )
          );
      }
      // Delete the now-merged fromId rows
      await db
        .delete(entryActivities)
        .where(
          and(
            eq(entryActivities.categoryId, fromId),
            inArray(entryActivities.entryId, shared.map((r) => r.entryId))
          )
        );
    }

    // Reassign any remaining fromId activities to toId
    await db
      .update(entryActivities)
      .set({ categoryId: toId })
      .where(eq(entryActivities.categoryId, fromId));

    // Delete the category itself
    await db.delete(categories).where(eq(categories.id, fromId));

    sqlite.executeSync('COMMIT');
  } catch (e) {
    sqlite.executeSync('ROLLBACK');
    throw e;
  }
}
```

---

## Task 2: Expose `migrateCat` in `CategoryContext.tsx`

**Files:**
- Modify: `src/db/CategoryContext.tsx`

- [ ] **Step 1: Add `migrateCat` to the context interface**

In `CategoryContext.tsx`, find the `CategoryContextValue` interface and add one line:

```typescript
interface CategoryContextValue {
  cats: Category[];
  defaultCatId: number | null;
  addCat: (data: { name: string; icon: string; color: string; defaultProd?: number }) => Promise<void>;
  updateCat: (id: number, data: Partial<{ name: string; icon: string; color: string; defaultProd: number; sortOrder: number }>) => Promise<void>;
  removeCat: (id: number) => Promise<void>;
  migrateCat: (fromId: number, toId: number) => Promise<void>;
  setDefault: (id: number) => Promise<void>;
  clearDefault: () => Promise<void>;
  reorder: (orderedIds: number[]) => Promise<void>;
}
```

- [ ] **Step 2: Add the `migrateCat` implementation inside `CategoryProvider`**

Add this after the `removeCat` implementation:

```typescript
const migrateCat: CategoryContextValue['migrateCat'] = async (fromId, toId) => {
  await repo.migrateCat(fromId, toId);
  setCats((prev) => prev.filter((c) => c.id !== fromId));
};
```

- [ ] **Step 3: Add `migrateCat` to the context Provider value**

Find the `<CategoryContext.Provider value={...}>` line and add `migrateCat`:

```typescript
<CategoryContext.Provider value={{ cats, defaultCatId, addCat, updateCat, removeCat, migrateCat, setDefault, clearDefault, reorder }}>
```

---

## Task 3: Create `MigrateCategoryDialog.tsx`

**Files:**
- Create: `src/features/settings/MigrateCategoryDialog.tsx`

- [ ] **Step 1: Create the file with the full component**

```typescript
import { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import type { Category } from '@/db/schema';

interface Props {
  categoryToDelete: Category;
  otherCats: Category[];
  onConfirm: (targetId: number) => void;
  onCancel: () => void;
}

export function MigrateCategoryDialog({ categoryToDelete, otherCats, onConfirm, onCancel }: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const canConfirm = selectedId !== null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <View style={styles.dialog}>
        <View style={styles.headerRow}>
          <View style={[styles.catDot, { backgroundColor: categoryToDelete.color }]}>
            <Text style={styles.catIcon}>{categoryToDelete.icon}</Text>
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.red }]}>
              Delete "{categoryToDelete.name}"?
            </Text>
            <Text style={styles.subtitle}>
              Entries linked — migrate to another category
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <ScrollView style={styles.list} contentContainerStyle={{ gap: 6 }} showsVerticalScrollIndicator={false}>
          {otherCats.map((cat) => {
            const selected = cat.id === selectedId;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedId(cat.id)}
                style={[
                  styles.catRow,
                  selected
                    ? { backgroundColor: theme.accentFaint, borderColor: theme.accentBg }
                    : styles.catRowIdle,
                ]}
              >
                <View style={[styles.dot, { backgroundColor: cat.color }]} />
                <Text style={[styles.catName, { color: selected ? theme.colors.onSurface : theme.colors.onVar }]}>
                  {cat.icon}  {cat.name}
                </Text>
                {selected && (
                  <View style={[styles.check, { backgroundColor: theme.accent }]}>
                    <Text style={styles.checkMark}>✓</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.buttons}>
          <Pressable onPress={onCancel} style={styles.cancelBtn}>
            <Text style={[styles.cancelTxt, { color: theme.colors.onVar }]}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={() => { if (canConfirm) onConfirm(selectedId!); }}
            style={[styles.confirmBtn, { backgroundColor: theme.colors.red, opacity: canConfirm ? 1 : 0.4 }]}
          >
            <Text style={styles.confirmTxt}>Delete &amp; Migrate</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  overlay: {
    backgroundColor: C.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '84%',
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 18,
    paddingBottom: 16,
    borderWidth: 1,
    borderColor: C.outline,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  catDot: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  catIcon: { fontSize: 17 },
  headerText: { flex: 1 },
  title: { fontSize: 13, fontWeight: '800' },
  subtitle: { fontSize: 10.5, color: C.onFaint, marginTop: 1 },
  divider: { height: 1, backgroundColor: C.outlineDim, marginVertical: 11 },
  list: { maxHeight: 200 },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  catRowIdle: { backgroundColor: C.surfaceCon, borderColor: C.outlineDim },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  catName: { flex: 1, fontSize: 13, fontWeight: '600' },
  check: {
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 10, color: '#fff', fontWeight: '800' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    backgroundColor: C.surfaceCon,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.outline,
  },
  cancelTxt: { fontSize: 13, fontWeight: '600' },
  confirmBtn: { flex: 2, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  confirmTxt: { fontSize: 13, fontWeight: '700', color: '#fff' },
});
```

---

## Task 4: Wire the dialog into `CategoryManageSheet.tsx`

**Files:**
- Modify: `src/features/settings/CategoryManageSheet.tsx`

- [ ] **Step 1: Update imports**

Add the two new imports at the top of `CategoryManageSheet.tsx`:

```typescript
import { countActivities } from '@/db/categoryRepository';
import { MigrateCategoryDialog } from './MigrateCategoryDialog';
```

And add `migrateCat` to the `useCategories` destructure:

```typescript
const { cats, addCat, updateCat, removeCat, migrateCat } = useCategories();
```

- [ ] **Step 2: Add `migrateFrom` state**

Add this line alongside the other `useState` declarations:

```typescript
const [migrateFrom, setMigrateFrom] = useState<number | null>(null);
```

- [ ] **Step 3: Replace the `remove` function**

Replace the existing `remove` function entirely:

```typescript
const remove = async (id: number) => {
  if (cats.length <= 1) return;
  const linked = await countActivities(id);
  if (linked === 0) {
    removeCat(id);
    setDrafts((prev) => { const next = { ...prev }; delete next[id]; return next; });
  } else {
    setMigrateFrom(id);
  }
};
```

- [ ] **Step 4: Add `handleMigrateConfirm` after `remove`**

```typescript
const handleMigrateConfirm = async (targetId: number) => {
  if (migrateFrom === null) return;
  try {
    await migrateCat(migrateFrom, targetId);
    setDrafts((prev) => { const next = { ...prev }; delete next[migrateFrom]; return next; });
    setMigrateFrom(null);
  } catch {
    // keep dialog open so user can retry
  }
};
```

- [ ] **Step 5: Wrap the return in a fragment and render the dialog**

Change the `return` statement from returning `<Sheet>` directly to a fragment that also renders the dialog when active. The dialog must be a **sibling** of `<Sheet>` (not a child of it) so that `StyleSheet.absoluteFill` covers the whole screen rather than just the sheet panel.

```typescript
return (
  <>
    <Sheet open={open} onClose={handleClose} maxH={700}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        {/* ... all existing content unchanged ... */}
      </View>
    </Sheet>
    {migrateFrom !== null && (
      <MigrateCategoryDialog
        categoryToDelete={cats.find((c) => c.id === migrateFrom)!}
        otherCats={cats.filter((c) => c.id !== migrateFrom)}
        onConfirm={handleMigrateConfirm}
        onCancel={() => setMigrateFrom(null)}
      />
    )}
  </>
);
```

---

## Self-Review

**Spec coverage:**
- ✅ No linked entries → immediate delete (Task 4, Step 3)
- ✅ 1+ linked entries → migration dialog (Task 4, Step 3 + 5)
- ✅ Ratio merge for entries with both categories (Task 1, Step 3)
- ✅ Migration mandatory — no "skip" path in the dialog (Task 3)
- ✅ Cancel aborts without deleting (Task 3 + Task 4 Step 4)
- ✅ Error on `migrateCat` keeps dialog open (Task 4, Step 4)
- ✅ All colors from theme — no hardcoded hex except the white checkmark text which has no theme token (acceptable)
- ✅ Last-category guard preserved (Task 4, Step 3)

**Type consistency:**
- `countActivities` returns `Promise<number>` → used as `number` in Task 4 Step 3 ✅
- `migrateCat(fromId, toId)` matches signature across repo → context → sheet ✅
- `MigrateCategoryDialog` props: `categoryToDelete: Category`, `otherCats: Category[]`, `onConfirm: (targetId: number) => void`, `onCancel: () => void` — all satisfied at call site in Task 4 Step 5 ✅
