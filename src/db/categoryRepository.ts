import { asc, eq, ne } from 'drizzle-orm';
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
