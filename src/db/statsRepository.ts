import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { db } from './client';
import { entries, entryActivities } from './schema';
import type { EntryWithActivities } from './entryRepository';

export type StatRow = { categoryId: number; hours: number; avgProd: number };

export async function getAvgProdByRange(start: string, end: string): Promise<number | null> {
  const result = await db
    .select({ avg: sql<number | null>`AVG(${entries.productivity})` })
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
      avgProd: sql<number>`COALESCE(AVG(${entries.productivity}), 0)`,
    })
    .from(entries)
    .innerJoin(entryActivities, eq(entryActivities.entryId, entries.id))
    .where(and(gte(entries.entryTime, start), lt(entries.entryTime, end)))
    .groupBy(entryActivities.categoryId)
    .orderBy(sql`SUM(${entryActivities.ratio}) DESC`);
  return rows.map((r) => ({
    categoryId: r.categoryId,
    hours: Number(r.hours),
    avgProd: Number(r.avgProd),
  }));
}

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
