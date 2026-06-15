import { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { getStatsByRange, getAvgRatingByRange } from '@/db/statsRepository';
import { useCategories } from '@/db/CategoryContext';
import { getRangeBounds } from '@/utils/range-bounds';
import { usePreference } from '@/hooks/use-preference';

export type StatsResult = {
  donutData:    { cat: string; hours: number }[];
  tableData:    { cat: string; hours: number; avg: number }[];
  totalHours:   number;
  avgRating:    number;
  prevAvgRating: number | null;
  topCat:       { categoryId: number } | null;
  loading:      boolean;
};

const EMPTY: Omit<StatsResult, 'loading'> = {
  donutData: [],
  tableData: [],
  totalHours: 0,
  avgRating: 0,
  prevAvgRating: null,
  topCat: null,
};

export function useStats(range: 'today' | 'week' | 'month'): StatsResult {
  const { cats } = useCategories();
  const { prefs } = usePreference(['theme_weekStart']);
  const weekStart = (prefs['theme_weekStart'] as 'Monday' | 'Sunday') || 'Monday';
  const [data, setData] = useState<Omit<StatsResult, 'loading'>>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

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
        const [start, end, prevStart, prevEnd] = getRangeBounds(range, weekStart);
        const [rows, avgRatingValue, prevAvgRatingValue] = await Promise.all([
          getStatsByRange(start, end),
          getAvgRatingByRange(start, end),
          getAvgRatingByRange(prevStart, prevEnd),
        ]);
        if (cancelled) return;

        const totalHours = rows.reduce((s, r) => s + r.hours, 0);

        const tableData = rows.map((r) => ({
          cat: String(r.categoryId),
          hours: r.hours,
          avg: r.avgRating,
        }));

        tableData.sort((a, b) => b.hours - a.hours);

        const donutData = rows.map((r) => ({ cat: String(r.categoryId), hours: r.hours }));

        setData({
          donutData,
          tableData,
          totalHours,
          avgRating: avgRatingValue ?? 0,
          prevAvgRating: prevAvgRatingValue,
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
  }, [range, refreshKey, cats, weekStart]);

  return { ...data, loading };
}
