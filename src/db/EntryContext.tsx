import React, { createContext, useContext, useCallback, useMemo } from 'react';
import * as repo from './entryRepository';
import type { EntryWithActivities, NewEntryInput, UpdateEntryInput } from './entryRepository';
import { getAvgRatingByRange } from './statsRepository';
import { localDateISO } from '@/utils/slotUtils';
import { updateWidgetData } from '@/native/WidgetBridge';

interface EntryMutationsValue {
  addEntry: (data: NewEntryInput) => Promise<EntryWithActivities>;
  updateEntry: (id: number, data: UpdateEntryInput) => Promise<void>;
  removeEntry: (id: number) => Promise<void>;
}

const EntryContext = createContext<EntryMutationsValue | null>(null);

async function syncWidget(): Promise<void> {
  const today = localDateISO(new Date());
  const nextDay = new Date();
  nextDay.setDate(nextDay.getDate() + 1);
  const avg = await getAvgRatingByRange(`${today}T00:00:00`, `${localDateISO(nextDay)}T00:00:00`);
  updateWidgetData(avg == null ? 0 : Math.round(avg), today);
}

export function EntryProvider({ children }: { children: React.ReactNode }) {
  const addEntry = useCallback<EntryMutationsValue['addEntry']>(async (data) => {
    const result = await repo.insert(data);
    syncWidget().catch(() => {});
    return result;
  }, []);

  const updateEntry = useCallback<EntryMutationsValue['updateEntry']>(async (id, data) => {
    await repo.update(id, data);
    syncWidget().catch(() => {});
  }, []);

  const removeEntry = useCallback<EntryMutationsValue['removeEntry']>(async (id) => {
    await repo.remove(id);
    syncWidget().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ addEntry, updateEntry, removeEntry }),
    [addEntry, updateEntry, removeEntry]
  );

  return (
    <EntryContext.Provider value={value}>
      {children}
    </EntryContext.Provider>
  );
}

export function useEntryMutations(): EntryMutationsValue {
  const ctx = useContext(EntryContext);
  if (!ctx) throw new Error('useEntryMutations must be used within EntryProvider');
  return ctx;
}
