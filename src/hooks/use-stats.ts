import { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { getStatsByRange, getAvgProdByRange } from '@/db/statsRepository';
import { useCategories } from '@/db/CategoryContext';

export type StatsResult = {
  donutData:   { cat: string; hours: number }[];
  tableData:   { cat: string; hours: number; avg: number }[];
  totalHours:  number;
  avgProd:     number;
  prevAvgProd: number | null;
  topCat:      { categoryId: number } | null;
  loading:     boolean;
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getRangeBounds(range: 'today' | 'week' | 'month'): [string, string, string, string] {
  const now = new Date();

  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const prevStart = new Date(start);
    prevStart.setDate(start.getDate() - 1);
    return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(start)];
  }

  if (range === 'week') {
    const day = now.getDay(); // 0=Sun … 6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);
    const nextMonday = new Date(monday);
    nextMonday.setDate(monday.getDate() + 7);
    const prevMonday = new Date(monday);
    prevMonday.setDate(monday.getDate() - 7);
    return [toLocalISO(monday), toLocalISO(nextMonday), toLocalISO(prevMonday), toLocalISO(monday)];
  }

  // month
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevEnd = new Date(start);
  return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(prevEnd)];
}

const EMPTY: Omit<StatsResult, 'loading'> = {
  donutData: [],
  tableData: [],
  totalHours: 0,
  avgProd: 0,
  prevAvgProd: null,
  topCat: null,
};

export function useStats(range: 'today' | 'week' | 'month'): StatsResult {
  const { cats } = useCategories();
  const [data, setData] = useState<Omit<StatsResult, 'loading'>>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  // Re-fetch when the Stats tab is focused (skip initial focus — useEffect handles mount)
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      setRefreshKey((k) => k + 1);
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setData(EMPTY);
      setLoading(true);
      try {
        const [start, end, prevStart, prevEnd] = getRangeBounds(range);
        const [rows, avgProdValue, prevAvgProdValue] = await Promise.all([
          getStatsByRange(start, end),
          getAvgProdByRange(start, end),
          getAvgProdByRange(prevStart, prevEnd),
        ]);
        if (cancelled) return;

        const totalHours = rows.reduce((s, r) => s + r.hours, 0);

        const rowsMap = new Map(rows.map((r) => [r.categoryId, r]));

        // Include all categories in cats
        const tableData = cats.map((c) => {
          const r = rowsMap.get(c.id);
          return {
            cat: String(c.id),
            hours: r ? r.hours : 0,
            avg: r ? r.avgProd : 0,
          };
        });

        // Add orphaned categories from rows
        const catIdsSet = new Set(cats.map((c) => c.id));
        for (const r of rows) {
          if (!catIdsSet.has(r.categoryId)) {
            tableData.push({
              cat: String(r.categoryId),
              hours: r.hours,
              avg: r.avgProd,
            });
          }
        }

        // Sort by hours DESC
        tableData.sort((a, b) => b.hours - a.hours);

        const donutData = rows.map((r) => ({ cat: String(r.categoryId), hours: r.hours }));

        setData({
          donutData,
          tableData,
          totalHours,
          avgProd: avgProdValue ?? 0,
          prevAvgProd: prevAvgProdValue,
          topCat: rows.length > 0 ? { categoryId: rows[0].categoryId } : null,
        });
      } catch (e) {
        if (!cancelled) {
          console.error('[useStats] failed to load stats:', e);
          setData(EMPTY);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [range, refreshKey, cats]);

  return { ...data, loading };
}
