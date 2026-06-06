import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { db } from './client';
import { entries, entryActivities } from './schema';

export type StatRow = { categoryId: number; hours: number; avgProd: number };

export async function getAvgProdByRange(start: string, end: string): Promise<number> {
  const result = await db
    .select({ avg: sql<number>`COALESCE(AVG(${entries.productivity}), 0)` })
    .from(entries)
    .where(and(gte(entries.entryTime, start), lt(entries.entryTime, end)));
  return result[0]?.avg ?? 0;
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
  return rows;
}
