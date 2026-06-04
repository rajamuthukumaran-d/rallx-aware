import React, { createContext, useContext } from 'react';
import * as repo from './entryRepository';
import type { EntryWithActivities, NewEntryInput, UpdateEntryInput } from './entryRepository';

interface EntryMutationsValue {
  addEntry: (data: NewEntryInput) => Promise<EntryWithActivities>;
  updateEntry: (id: number, data: UpdateEntryInput) => Promise<void>;
  removeEntry: (id: number) => Promise<void>;
}

const EntryContext = createContext<EntryMutationsValue | null>(null);

export function EntryProvider({ children }: { children: React.ReactNode }) {
  const addEntry: EntryMutationsValue['addEntry'] = (data) => repo.insert(data);
  const updateEntry: EntryMutationsValue['updateEntry'] = (id, data) => repo.update(id, data);
  const removeEntry: EntryMutationsValue['removeEntry'] = (id) => repo.remove(id);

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
