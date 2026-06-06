import { eq, inArray, like } from 'drizzle-orm';
import { db, sqlite } from './client';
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
        productivity: data.productivity,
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
    if (data.productivity !== undefined) fields.productivity = data.productivity;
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
