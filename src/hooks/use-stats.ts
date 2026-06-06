import { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { getStatsByRange, getAvgProdByRange } from '@/db/statsRepository';
import { useCategories } from '@/db/CategoryContext';
import { getRangeBounds } from '@/utils/range-bounds';

export type StatsResult = {
  donutData:   { cat: string; hours: number }[];
  tableData:   { cat: string; hours: number; avg: number }[];
  totalHours:  number;
  avgProd:     number;
  prevAvgProd: number | null;
  topCat:      { categoryId: number } | null;
  loading:     boolean;
};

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
