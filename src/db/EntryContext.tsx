import React, { createContext, useContext } from 'react';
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

export function EntryProvider({ children }: { children: React.ReactNode }) {
  async function syncWidget(): Promise<void> {
    const today = localDateISO(new Date());
    const avg = await getAvgRatingByRange(`${today}T00:00:00`, `${today}T23:59:59`);
    updateWidgetData(avg == null ? 0 : Math.round(avg), today);
  }

  const addEntry: EntryMutationsValue['addEntry'] = async (data) => {
    const result = await repo.insert(data);
    syncWidget().catch(() => {});
    return result;
  };

  const updateEntry: EntryMutationsValue['updateEntry'] = async (id, data) => {
    await repo.update(id, data);
    syncWidget().catch(() => {});
  };

  const removeEntry: EntryMutationsValue['removeEntry'] = async (id) => {
    await repo.remove(id);
    syncWidget().catch(() => {});
  };

  return (
    <EntryContext.Provider value={{ addEntry, updateEntry, removeEntry }}>
      {children}
    </EntryContext.Provider>
  );
}

export function useEntryMutations(): EntryMutationsValue {
  const ctx = useContext(EntryContext);
  if (!ctx) throw new Error('useEntryMutations must be used within EntryProvider');
  return ctx;
}
