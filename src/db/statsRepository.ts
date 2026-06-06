import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { db } from './client';
import { entries, entryActivities } from './schema';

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
