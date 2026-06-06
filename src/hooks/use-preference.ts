import { useState, useEffect, useRef } from 'react';
import { storage } from '@/storage';

type PrefValue = boolean | string | number;

function readValue(key: string): PrefValue | undefined {
  const raw = storage.getString(key);
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as PrefValue;
  } catch {
    return raw;
  }
}

function readKeys(keys: string[]): Record<string, PrefValue | undefined> {
  const result: Record<string, PrefValue | undefined> = {};
  for (const key of keys) {
    result[key] = readValue(key);
  }
  return result;
}

export function usePreference(keys?: string[]) {
  const keysRef = useRef(keys);

  useEffect(() => {
    keysRef.current = keys;
  });

  const [prefs, setPrefs] = useState<Record<string, PrefValue | undefined>>(
    () => (keys ? readKeys(keys) : readKeys(storage.getAllKeys()))
  );

  useEffect(() => {
    const subscription = storage.addOnValueChangedListener((changedKey) => {
      const k = keysRef.current;
      if (k === undefined || k.includes(changedKey)) {
        setPrefs((prev) => ({ ...prev, [changedKey]: readValue(changedKey) }));
      }
    });
    return () => subscription.remove();
  }, []);

  const set = (key: string, value: PrefValue) => {
    storage.set(key, JSON.stringify(value));
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  return { prefs, set };
}
