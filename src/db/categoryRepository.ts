import { asc, count, eq, ne, and, inArray, sql } from 'drizzle-orm';
import { db, beginTransaction, commitTransaction, rollbackTransaction } from './client';
import { categories, entryActivities } from './schema';

export type { Category, NewCategory } from './schema';

export async function getAll() {
  return db.select().from(categories).orderBy(asc(categories.sortOrder));
}

export async function insert(data: {
  name: string;
  icon: string;
  color: string;
  defaultRating?: number;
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
  data: Partial<{ name: string; icon: string; color: string; defaultRating: number; sortOrder: number }>
) {
  await db.update(categories).set(data).where(eq(categories.id, id));
}

export async function remove(id: number) {
  await db.delete(categories).where(eq(categories.id, id));
}

export async function countActivities(id: number): Promise<number> {
  const result = await db
    .select({ value: count() })
    .from(entryActivities)
    .where(eq(entryActivities.categoryId, id));
  return result[0]?.value ?? 0;
}

export async function migrateCat(fromId: number, toId: number): Promise<void> {
  if (fromId === toId) throw new Error('migrateCat: fromId and toId must be different');
  // beginTransaction() and the subsequent async Drizzle queries use different op-sqlite
  // pipelines, so atomicity is best-effort. TODO: switch to db.transaction() when available.
  beginTransaction();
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
          .set({ ratio: sql`${entryActivities.ratio} + ${row.ratio}` })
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

    commitTransaction();
  } catch (e) {
    rollbackTransaction();
    throw e;
  }
}

export async function setDefault(id: number) {
  await db.update(categories).set({ isDefault: 0 }).where(ne(categories.id, id));
  await db.update(categories).set({ isDefault: 1 }).where(eq(categories.id, id));
}

export async function clearDefault() {
  await db.update(categories).set({ isDefault: 0 });
}

export async function reorder(orderedIds: number[]) {
  await Promise.all(
    orderedIds.map((id, i) =>
      db.update(categories).set({ sortOrder: i }).where(eq(categories.id, id))
    )
  );
}
