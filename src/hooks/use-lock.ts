import { usePreference } from './use-preference';
import { storage } from '@/storage';

export function useLock() {
  const { prefs, set } = usePreference(['lock_enabled', 'lock_pin', 'lock_biometrics']);
  const isEnabled = (prefs['lock_enabled'] as boolean) ?? false;
  const pin = (prefs['lock_pin'] as string) ?? '';
  const isBiometricsEnabled = (prefs['lock_biometrics'] as boolean) ?? false;

  return {
    isEnabled,
    pin,
    isBiometricsEnabled,
    setPin: (p: string) => set('lock_pin', p),
    setEnabled: (v: boolean) => set('lock_enabled', v),
    setBiometrics: (v: boolean) => set('lock_biometrics', v),
    clearAll: () => {
      set('lock_enabled', false);
      set('lock_pin', '');
      set('lock_biometrics', false);
    },
  };
}

export function clearLockStateSync() {
  storage.remove('lock_enabled');
  storage.remove('lock_pin');
  storage.remove('lock_biometrics');
}

export function readLockState(): { isEnabled: boolean; isBiometricsEnabled: boolean; pin: string } {
  const parse = <T>(key: string, fallback: T): T => {
    const raw = storage.getString(key);
    if (raw === undefined) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };
  return {
    isEnabled: parse('lock_enabled', false),
    isBiometricsEnabled: parse('lock_biometrics', false),
    pin: parse('lock_pin', ''),
  };
}
