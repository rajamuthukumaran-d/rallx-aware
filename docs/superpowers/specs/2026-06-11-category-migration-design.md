# Category Migration on Delete

**Date:** 2026-06-11
**Branch:** feat/pomodora-timer (or new branch)

## Problem

When a user deletes a category in Settings, any `entry_activities` rows referencing that `category_id` become orphaned. There is no way to preserve or reassign that historical data.

## Goal

When deleting a category that has linked entries, require the user to migrate those entries to another category before the delete is allowed. If no entries are linked, delete immediately with no extra steps.

---

## User Flow

1. User opens Settings → Categories sheet.
2. User taps the delete button on a category once → button arms (turns red, 2 s timer).
3. User taps delete again → `remove(id)` fires.
4. **No linked entries** → category is deleted immediately, no dialog shown.
5. **1+ linked entries** → a centered modal dialog appears over the dimmed sheet.
6. User selects a target category from the list (all categories except the one being deleted).
7. "Delete & Migrate" button enables. User taps it.
8. Migration runs atomically (see Data layer). Dialog closes. Category disappears from the list.
9. User can tap Cancel at any point to dismiss the dialog and abort the delete.

---

## Data Layer (`categoryRepository.ts`)

### `countActivities(id: number): Promise<number>`

```sql
SELECT count(*) FROM entry_activities WHERE category_id = id
```

Returns 0 if no entries reference this category.

### `migrateCat(fromId: number, toId: number): Promise<void>`

Runs in a single SQLite transaction:

1. **Merge:** For entries that have activities for **both** `fromId` and `toId`, add the `fromId` ratio to the existing `toId` row, then delete the `fromId` row.
   - Prevents duplicate `(entryId, categoryId)` pairs after migration.
   - Example: entry has Work 40% + Study 60% → delete Work, migrate to Study → Study becomes 100%.
2. **Reassign:** Update remaining `entry_activities` rows where `category_id = fromId` to `category_id = toId`.
3. **Delete:** Delete the category row from `categories`.

---

## Context (`CategoryContext.tsx`)

Add to interface and provider:

```ts
migrateCat: (fromId: number, toId: number) => Promise<void>
```

Implementation calls `repo.migrateCat(fromId, toId)` then removes the category from local state.

---

## Components

### `CategoryManageSheet.tsx` — changes only

- Add state: `migrateFrom: number | null` (null = no dialog shown).
- Replace direct `removeCat(id)` call in `remove()` with:
  1. Call `countActivities(id)`.
  2. If count === 0 → call `removeCat(id)` directly.
  3. If count > 0 → `setMigrateFrom(id)`.
- Render `<MigrateCategoryDialog>` when `migrateFrom !== null`, passing:
  - `categoryToDelete`: the Category object for `migrateFrom`
  - `otherCats`: all cats except `migrateFrom`
  - `onConfirm(targetId)`: calls `migrateCat(migrateFrom, targetId)`, then `setMigrateFrom(null)`
  - `onCancel`: `setMigrateFrom(null)`

### `MigrateCategoryDialog.tsx` — new file

**Location:** `src/features/settings/MigrateCategoryDialog.tsx`

**Props:**
```ts
interface Props {
  categoryToDelete: Category;
  otherCats: Category[];
  onConfirm: (targetId: number) => void;
  onCancel: () => void;
}
```

**Renders:**
- `View` with `StyleSheet.absoluteFill` as overlay (backdrop color from `theme.colors.backdrop`).
- Centered card (`theme.colors.surface` background, `theme.colors.outline` border, `borderRadius: 22`).
- Header row: category icon + name, red "Delete X?" title (`theme.colors.red`), subtitle in `theme.colors.onFaint`.
- Divider line (`theme.colors.outlineDim`).
- `ScrollView` list of other categories — each row uses `theme.colors.surfaceCon` background, selected row uses `theme.accentFaint` background + `theme.accentBg` border + accent checkmark.
- Two buttons: Cancel (`theme.colors.surfaceCon` bg, `theme.colors.onVar` text) and "Delete & Migrate" (`theme.colors.red` bg, white text). "Delete & Migrate" is `opacity: 0.4` and non-pressable when no target is selected.
- All colors from `useTheme()` / `useStyles()` — no hardcoded hex values.

**Internal state:** `selectedId: number | null`

---

## Error Handling

- `countActivities` and `migrateCat` can throw if SQLite fails. Wrap the `onConfirm` handler in a try/catch; on error keep the dialog open (don't close it) so the user can retry or cancel.
- The existing guard `if (cats.length <= 1) return` stays in place — the last category can never be deleted.

---

## Out of Scope

- Undo / undo-stack after migration.
- Batch-deleting multiple categories at once.
- Animating the dialog in/out (plain mount/unmount is sufficient for v1).
