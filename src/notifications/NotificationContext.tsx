import React, { createContext, useContext, useState } from 'react';

interface NotificationContextValue {
  pendingEntryTime: string | null;
  setPendingEntryTime: (t: string | null) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [pendingEntryTime, setPendingEntryTime] = useState<string | null>(null);
  return (
    <NotificationContext.Provider value={{ pendingEntryTime, setPendingEntryTime }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
}
