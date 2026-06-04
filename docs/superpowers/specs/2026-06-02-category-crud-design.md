# Category CRUD — Database Integration Design

**Date:** 2026-06-02
**Status:** Approved

---

## Overview

Replace the in-memory mock-data categories with a persistent SQLite database using **op-sqlite** and **Drizzle ORM**. The UI (`CategoryManageSheet`, `SettingsScreen`) already has full CRUD wired up via `useState`; this spec swaps that state source for a real DB-backed context.

---

## Dependencies

| Package                   | Role                                    |
|---------------------------|-----------------------------------------|
| `@op-engineering/op-sqlite` | Native SQLite driver                  |
| `drizzle-orm`             | Type-safe query builder (runtime)       |
| `drizzle-kit`             | Schema migration CLI (devDependency)    |

> **Note:** op-sqlite requires a custom dev build (EAS Build or `expo-dev-client`). It does not work in Expo Go.

---

## Schema

File: `src/db/schema.ts`

```ts
export const categories = sqliteTable('categories', {
  id:          integer('id').primaryKey({ autoIncrement: true }),
  name:        text('name').notNull().unique(),
  icon:        text('icon').notNull(),           // emoji
  color:       text('color').notNull(),          // hex string
  defaultProd: integer('default_productivity'),  // 1–5
  isDefault:   integer('is_default').default(0), // 1 = shipped default
  sortOrder:   integer('sort_order').default(0),
  createdAt:   text('created_at').notNull(),     // ISO-8601
});
```

**Primary key:** `INTEGER PRIMARY KEY AUTOINCREMENT` — Drizzle manages ID generation.

---

## Database Initialization

File: `src/db/client.ts`

- Opens `rallx.db` in the app's document directory via op-sqlite
- Initializes a Drizzle client from that connection
- Runs all pending Drizzle migrations on app launch
- Exports a singleton `db` instance consumed by the repository

---

## Seed Data

File: `src/db/seeds.ts`

On first launch (empty `categories` table), insert the 17 PRD defaults:

| Name            | Icon | defaultProd |
|-----------------|------|-------------|
| Work            | 💻   | 5           |
| Meetings        | 📅   | 3           |
| Learning        | 📚   | 4           |
| Exercise        | 🏃   | 4           |
| Administration  | 📧   | 2           |
| Break           | ☕   | 2           |
| Movies          | 🍿   | 1           |
| Series          | 🎬   | 1           |
| Chores          | 🏠   | 3           |
| Gaming          | 🎮   | 1           |
| Short videos    | 📱   | 1           |
| Youtube         | 📺   | 1           |
| Cooking         | 🍳   | 3           |
| Social          | 💬   | 3           |
| Sports          | ⚽   | 4           |
| Grooming        | 🚿   | 3           |
| Travel          | 🚗   | 3           |

All seeded rows have `isDefault = 1`. Users can rename, recolor, or delete them.

---

## Repository Layer

File: `src/db/categoryRepository.ts`

Pure async functions — no React. Each wraps a Drizzle query.

```ts
getAll(): Promise<Category[]>
  // SELECT * FROM categories ORDER BY sort_order ASC

insert(data: NewCategory): Promise<Category>
  // INSERT INTO categories ... RETURNING *

update(id: number, data: Partial<NewCategory>): Promise<void>
  // UPDATE categories SET ... WHERE id = ?

remove(id: number): Promise<void>
  // DELETE FROM categories WHERE id = ?

seedDefaults(): Promise<void>
  // Inserts PRD defaults only if table is empty
```

`Category` type is inferred from the Drizzle schema (`typeof categories.$inferSelect`) and exported from here — it replaces the `Category` interface in `mock-data.ts`.

---

## Context / Provider

File: `src/db/CategoryContext.tsx`

`CategoryProvider` mounts in `src/app/_layout.tsx` and:
1. Initializes the DB client and runs migrations
2. Calls `seedDefaults()` if categories table is empty
3. Loads all categories into React state

Exposed via `useCategories()` hook:

```ts
{
  cats:       Category[]
  addCat:     (icon: string, name: string, color: string, defaultProd?: number) => Promise<void>
  updateCat:  (id: number, data: Partial<NewCategory>) => Promise<void>
  removeCat:  (id: number) => Promise<void>
  reorder:    (orderedIds: number[]) => Promise<void>
}
```

`reorder` updates `sort_order` for each category — scaffolded now for future drag-to-reorder UI, called with a no-op initially.

---

## UI Changes

### `src/features/settings/SettingsScreen.tsx`
- Remove `useState<Category[]>` and `CATEGORIES` import
- Replace with `const { cats } = useCategories()`
- Pass `cats` down to `CategoryManageSheet` as before

### `src/features/settings/CategoryManageSheet.tsx`
- Replace `setCats(...)` calls with `addCat`, `updateCat`, `removeCat` from `useCategories()`
- Field name updates: `emoji` → `icon`, `label` → `name` (matches DB schema)
- All mutations are async; show no loading state (ops are fast enough on SQLite)

### `src/data/mock-data.ts`
- Remove `Category` interface and `CATEGORIES` export (replaced by DB types)
- Keep `Activity`, `Entry`, `DayEntry`, `TODAY_ENTRIES`, `WEEK_STATS`, `DAY_DATA`, `CALENDAR_TODAY`, `DAY_ENTRIES`, `CAT_PALETTE`, `getCatMap` — entries still use mock data

---

## File Structure

```
src/
  db/
    schema.ts            -- Drizzle table definitions
    client.ts            -- DB open + Drizzle init (singleton)
    seeds.ts             -- Default category seed data
    categoryRepository.ts -- Pure CRUD functions
    CategoryContext.tsx  -- Provider + useCategories hook
  drizzle/               -- Generated migration SQL files (drizzle-kit output)
drizzle.config.ts        -- drizzle-kit config (project root)
```

---

## Out of Scope (this spec)

- `defaultCat` preference (which category is the default) — stored in MMKV, separate task
- Entries table — separate task
- Pomodoro sessions table — separate task
- Drag-to-reorder UI — `reorder()` is scaffolded but no UI yet
