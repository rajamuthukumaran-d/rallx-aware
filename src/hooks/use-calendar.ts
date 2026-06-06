import { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { getByDate, type EntryWithActivities } from '@/db/entryRepository';

export function useCalendarData(year: number, month: number) {
  const [entries, setEntries] = useState<EntryWithActivities[]>([]);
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
      setLoading(true);
      try {
        const monthStr = `${year}-${String(month).padStart(2, '0')}`;
        const data = await getByDate(monthStr);
        if (!cancelled) {
          // Sort entries by time
          data.sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime());
          setEntries(data);
        }
      } catch (e) {
        console.error('Failed to load calendar data', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [year, month, refreshKey]);

  const dayData: Record<number, number> = {};
  const entriesByDay: Record<number, EntryWithActivities[]> = {};

  for (const e of entries) {
    // entryTime is ISO string "2026-06-07T10:00:00.000Z"
    // Using local date extraction
    const d = new Date(e.entryTime).getDate();
    if (!entriesByDay[d]) entriesByDay[d] = [];
    entriesByDay[d].push(e);
  }

  for (const [dayStr, dayEntries] of Object.entries(entriesByDay)) {
    const day = parseInt(dayStr, 10);
    const sum = dayEntries.reduce((acc, curr) => acc + curr.productivity, 0);
    dayData[day] = sum / dayEntries.length;
  }

  return { dayData, entriesByDay, loading, refreshKey };
}
