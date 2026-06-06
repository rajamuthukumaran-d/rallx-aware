import { useState, useEffect, useCallback } from 'react';
import * as repo from '@/db/entryRepository';
import type { EntryWithActivities } from '@/db/entryRepository';

export function useEntries(dateISO: string): {
  entries: EntryWithActivities[];
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [entries, setEntries] = useState<EntryWithActivities[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await repo.getByDate(dateISO);
      setEntries(result);
    } finally {
      setLoading(false);
    }
  }, [dateISO]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return { entries, loading, refresh: load };
}
