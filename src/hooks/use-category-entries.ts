import { useState, useEffect } from 'react';
import { getRangeBounds } from '@/utils/range-bounds';
import { getEntriesByCategoryAndRange } from '@/db/statsRepository';
import type { EntryWithActivities } from '@/db/entryRepository';
import { usePreference } from '@/hooks/use-preference';

export type DayGroup = {
  date: string;
  label: string;
  entries: EntryWithActivities[];
};

function dayLabel(dateISO: string, range: 'today' | 'week' | 'month'): string {
  if (range === 'today') return 'Today';
  const d = new Date(`${dateISO}T12:00:00`);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function useCategoryEntries(
  catId: string | null,
  range: 'today' | 'week' | 'month'
): { groups: DayGroup[]; loading: boolean } {
  const { prefs } = usePreference(['theme_weekStart']);
  const weekStart = (prefs['theme_weekStart'] as 'Monday' | 'Sunday') || 'Monday';
  
  const [groups, setGroups] = useState<DayGroup[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!catId) {
        setGroups([]);
        setLoading(false);
        return;
      }
      setGroups([]);
      setLoading(true);
      try {
        const [start, end] = getRangeBounds(range, weekStart);
        const allEntries = await getEntriesByCategoryAndRange(parseInt(catId, 10), start, end);
        if (cancelled) return;

        const map = new Map<string, EntryWithActivities[]>();
        for (const e of allEntries) {
          const date = e.entryTime.slice(0, 10);
          if (!map.has(date)) map.set(date, []);
          map.get(date)!.push(e);
        }

        setGroups(
          Array.from(map.entries()).map(([date, entries]) => ({
            date,
            label: dayLabel(date, range),
            entries,
          }))
        );
      } catch (err) {
        if (!cancelled) {
          console.error('[useCategoryEntries]', err);
          setGroups([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [catId, range, weekStart]);

  return { groups, loading };
}
