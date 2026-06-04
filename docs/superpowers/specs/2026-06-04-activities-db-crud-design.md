# Activities DB CRUD — Design Spec

**Date:** 2026-06-04  
**Branch:** feat/activity  
**Status:** Approved — ready for implementation

---

## 1. Goal

Replace all mock entry data on the Home screen with real SQLite persistence. Users can create, edit, and delete journal entries (each entry covers one hour slot and has one or more category-split activities) backed by op-sqlite via Drizzle ORM.

---

## 2. Data Model

Two new tables alongside the existing `categories` table.

### `entries`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | |
| `note` | TEXT | NULLABLE | Optional free-text, max 500 chars |
| `productivity` | INTEGER | NOT NULL | 1–5 |
| `entry_time` | TEXT | NOT NULL | ISO-8601 at the hour boundary e.g. `2026-06-04T09:00:00.000Z` |
| `source` | TEXT | DEFAULT `"manual"` | `"manual"` \| `"notification"` \| `"pomodoro"` |
| `created_at` | TEXT | NOT NULL | Actual creation timestamp |

### `entry_activities`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | |
| `entry_id` | INTEGER | NOT NULL | FK → entries.id |
| `category_id` | INTEGER | NOT NULL | FK → categories.id |
| `ratio` | REAL | NOT NULL | 0.0–1.0; ratios for an entry always sum to 1.0 |

- One `entry` per hour slot per day (enforced at application level via `getByEntryTime` check).
- One or more `entry_activities` per entry.
- Deleting an entry manually deletes its activities (op-sqlite does not enforce FK cascades by default).

---

## 3. Architecture

### Layer overview

```
UI (HomeScreen, NewEntrySheet, EntryCard)
        ↓ calls mutations via
EntryContext  (write-only — addEntry, updateEntry, removeEntry)
        ↓ and reads via
useEntries(dateISO)  (per-screen query hook → returns entries + refresh())
        ↓ both call
entryRepository  (pure async Drizzle functions)
        ↓
op-sqlite / Drizzle ORM
```

### `src/db/entryRepository.ts`

Pure async functions — no React, no state:

- `getByDate(dateISO: string): Promise<EntryWithActivities[]>` — two queries (entries filtered by day range, activities for those IDs), merged in JS.
- `getByEntryTime(entryTime: string): Promise<EntryWithActivities | undefined>` — single entry lookup for duplicate-slot detection.
- `insert(data: NewEntryInput): Promise<EntryWithActivities>` — inserts `entries` row + `entry_activities` rows in a Drizzle transaction.
- `update(id: number, data: UpdateEntryInput): Promise<void>` — updates entry fields + deletes and re-inserts activities in a transaction.
- `remove(id: number): Promise<void>` — deletes activities then the entry row.

**Input types:**
```ts
type NewEntryInput = {
  entryTime: string;
  note: string;
  productivity: number;
  source: string;
  activities: { categoryId: number; ratio: number }[];
};

type UpdateEntryInput = Partial<Pick<NewEntryInput, 'note' | 'productivity' | 'activities'>>;

type EntryWithActivities = {
  id: number;
  note: string;
  productivity: number;
  entryTime: string;
  source: string;
  createdAt: string;
  activities: { id: number; categoryId: number; ratio: number }[];
};
```

### `src/db/EntryContext.tsx`

Mutation-only context — holds no entries state:

```ts
interface EntryMutationsValue {
  addEntry: (data: NewEntryInput) => Promise<EntryWithActivities>;
  updateEntry: (id: number, data: UpdateEntryInput) => Promise<void>;
  removeEntry: (id: number) => Promise<void>;
}
```

Thin wrapper that calls through to the repository. Wrapped around the app in `_layout.tsx` alongside `CategoryProvider`.

### `src/hooks/use-entries.ts`

Per-screen query hook:

```ts
function useEntries(dateISO: string): {
  entries: EntryWithActivities[];
  loading: boolean;
  refresh: () => Promise<void>;
}
```

Fetches on mount and when `dateISO` changes. HomeScreen calls `refresh()` after any mutation resolves.

---

## 4. Home Screen

### Slot generation

A helper `generateSlots(dateISO: string): string[]` produces ISO-8601 hour-boundary strings for the day's visible range:

- **Today:** 6 AM through current hour (e.g. at 3:45 PM → slots 06:00–15:00 inclusive).
- **Past days:** 6 AM through 10 PM (fixed 17-slot range).
- **Future days:** empty array → shows "Nothing logged yet" placeholder.

### Rendering

Each slot is resolved against loaded entries:
- **Filled slot:** renders `EntryCard`. Tapping opens `NewEntrySheet` in edit mode.
- **Empty slot:** renders dashed tappable card. Tapping opens `NewEntrySheet` in create mode with that slot pre-filled.

### Show/hide empty slots toggle

- Local `showEmpty` state, default `true`.
- Icon button in the date nav row (right of the right chevron) toggles the state.
- When `false`: only filled entries render; empty slots are filtered out.
- When no entries exist for the day and `showEmpty = false`: single "Nothing logged yet" placeholder.

### FAB

Always pre-fills to the current hour boundary. If an entry already exists for that slot, opens in edit mode instead of create mode.

---

## 5. NewEntrySheet

### Props

```ts
interface Props {
  open: boolean;
  onClose: () => void;
  entryTime: string;                      // ISO-8601 hour boundary
  slotLabel: string;                      // display string e.g. "3:00–4:00 PM"
  existingEntry?: EntryWithActivities;    // present → edit mode
}
```

### Create mode

- Default category pre-selected (first category or default category from CategoryContext).
- Productivity pre-filled from selected category's `defaultProd`.
- Note empty.
- Save → `addEntry(...)` → `refresh()` → `onClose()`.
- Duplicate guard: if `addEntry` detects an existing entry for the slot, sheet switches to edit mode with that entry.

### Edit mode

- Activities, productivity, note pre-populated from `existingEntry`.
- Save → `updateEntry(id, ...)` → `refresh()` → `onClose()`.
- **Delete button** at bottom (destructive style). Tapping shows `Alert.alert` confirmation. On confirm → `removeEntry(id)` → `refresh()` → `onClose()`.

---

## 6. EntryCard

- Accepts `EntryWithActivities` instead of the mock `Entry` type.
- Adds `onPress?: () => void` prop — HomeScreen passes a handler that opens the sheet in edit mode.
- Category lookup via `useCategories()` (unchanged).

---

## 7. Files Changed

| File | Action |
|---|---|
| `src/db/schema.ts` | Add `entries` + `entryActivities` table definitions |
| `src/db/client.ts` | Add `CREATE TABLE IF NOT EXISTS` for both new tables |
| `src/db/entryRepository.ts` | **New** — CRUD functions |
| `src/db/EntryContext.tsx` | **New** — mutation context |
| `src/hooks/use-entries.ts` | **New** — query hook |
| `src/app/_layout.tsx` | Wrap with `EntryProvider` |
| `src/features/home/HomeScreen.tsx` | Real data, slot generation, show/hide toggle |
| `src/features/home/NewEntrySheet.tsx` | Create + edit modes, delete |
| `src/features/home/EntryCard.tsx` | Real type, `onPress` prop |
| `src/data/mock-data.ts` | Remove `TODAY_ENTRIES`, `Entry` type (keep stats/calendar mocks) |

---

## 8. PRD Updates Required

After implementation, update `docs/PRD.md § 3.2` to:
- Replace the single-`category_id` `entries` table definition with the two-table design (`entries` + `entry_activities`).
- Note that application-level uniqueness enforces one entry per hour slot (not a DB constraint).
