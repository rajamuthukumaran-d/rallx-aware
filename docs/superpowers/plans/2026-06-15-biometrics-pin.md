# App Lock — PIN + Biometrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an optional full-screen overlay lock to Rallx Aware that requires a 4-digit PIN (with optional biometric shortcut) on cold start.

**Architecture:** A `LockGate` component wraps `AppShell` in `_layout.tsx` and renders an opaque full-screen overlay when the app is locked. Lock state is stored in MMKV via 3 keys. Setup and disable are handled via a bottom sheet opened from a new Security section in Settings.

**Tech Stack:** `expo-local-authentication` (new), `react-native-mmkv` (already installed), `react-native-reanimated` (already installed)

> **Note:** No test suite is configured in this project (per CLAUDE.md). TDD steps are replaced with manual app verification steps.

---

### Task 1: Install expo-local-authentication

**Files:**
- Modify: `package.json` (auto-updated by expo install)

- [ ] **Step 1: Install the package**

  Run: `npx expo install expo-local-authentication`

  Expected: `expo-local-authentication` appears in `package.json` under `dependencies`.

- [ ] **Step 2: Rebuild the native client**

  Run: `pnpm run android`

  Expected: App launches on device/emulator without errors. All 5 tabs work.

---

### Task 2: Create `src/hooks/use-lock.ts`

**Files:**
- Create: `src/hooks/use-lock.ts`

`useLock()` is a reactive hook (wraps `usePreference`) for Settings display and `LockSetupSheet` writes. `readLockState()` is a synchronous one-shot read for `LockGate` to call at mount time.

- [ ] **Step 1: Create the file**

  Create `src/hooks/use-lock.ts`:

  ```ts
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
        storage.delete('lock_enabled');
        storage.delete('lock_pin');
        storage.delete('lock_biometrics');
      },
    };
  }

  export function readLockState(): { isEnabled: boolean; isBiometricsEnabled: boolean; pin: string } {
    const parse = <T>(key: string, fallback: T): T => {
      const raw = storage.getString(key);
      return raw !== undefined ? (JSON.parse(raw) as T) : fallback;
    };
    return {
      isEnabled: parse('lock_enabled', false),
      isBiometricsEnabled: parse('lock_biometrics', false),
      pin: parse('lock_pin', ''),
    };
  }
  ```

---

### Task 3: Create `src/features/lock/PinPad.tsx`

**Files:**
- Create: `src/features/lock/PinPad.tsx`

Controlled numeric PIN entry component. Parent owns `value`; `onComplete` fires when length reaches 4.

- [ ] **Step 1: Create the file**

  Create `src/features/lock/PinPad.tsx`:

  ```tsx
  import { View, Text, Pressable, StyleSheet } from 'react-native';
  import { useStyles } from '@/hooks/use-theme';
  import { ThemeColors } from '@/constants/theme';

  interface PinPadProps {
    value: string;
    onChange: (v: string) => void;
    onComplete: (pin: string) => void;
    disabled?: boolean;
    error?: string;
  }

  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

  export function PinPad({ value, onChange, onComplete, disabled, error }: PinPadProps) {
    const styles = useStyles(createStyles);

    const handleKey = (key: string) => {
      if (disabled || key === '') return;
      if (key === '⌫') {
        onChange(value.slice(0, -1));
        return;
      }
      const next = value + key;
      onChange(next);
      if (next.length === 4) onComplete(next);
    };

    return (
      <View style={styles.container}>
        <View style={styles.dots}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
          ))}
        </View>
        {error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <View style={styles.errorPlaceholder} />
        )}
        <View style={styles.grid}>
          {KEYS.map((key, idx) => (
            <Pressable
              key={idx}
              style={({ pressed }) => [
                styles.key,
                key === '' && styles.keyInvisible,
                pressed && key !== '' && styles.keyPressed,
                (disabled || value.length === 4) && styles.keyDisabled,
              ]}
              onPress={() => handleKey(key)}
              disabled={key === ''}
            >
              <Text style={[styles.keyLabel, key === '⌫' && styles.keyBackspace]}>
                {key}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  const createStyles = (C: ThemeColors) => StyleSheet.create({
    container: { alignItems: 'center', gap: 20 },
    dots: { flexDirection: 'row', gap: 18 },
    dot: {
      width: 14, height: 14, borderRadius: 7,
      borderWidth: 2, borderColor: C.outline,
    },
    dotFilled: { backgroundColor: C.onSurface, borderColor: C.onSurface },
    error: { fontSize: 13, color: C.error, textAlign: 'center' },
    errorPlaceholder: { height: 18 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', width: 252 },
    key: { width: 84, height: 70, alignItems: 'center', justifyContent: 'center' },
    keyInvisible: { opacity: 0 },
    keyPressed: { backgroundColor: C.surfaceHi, borderRadius: 12 },
    keyDisabled: { opacity: 0.45 },
    keyLabel: { fontSize: 26, fontWeight: '400', color: C.onSurface },
    keyBackspace: { fontSize: 22 },
  });
  ```

---

### Task 4: Create `src/features/lock/LockGate.tsx`

**Files:**
- Create: `src/features/lock/LockGate.tsx`

Full-screen opaque overlay with the lock state machine. Reads MMKV once synchronously at mount via `readLockState()` so the initial status is known before the first render — no flicker for non-locked users, no flash of app content for locked users.

- [ ] **Step 1: Create the file**

  Create `src/features/lock/LockGate.tsx`:

  ```tsx
  import React, { useState, useEffect, useRef, useCallback } from 'react';
  import { View, Text, Pressable, StyleSheet } from 'react-native';
  import Animated, {
    useSharedValue, useAnimatedStyle, withTiming, runOnJS,
  } from 'react-native-reanimated';
  import * as LocalAuthentication from 'expo-local-authentication';
  import { useStyles, useTheme } from '@/hooks/use-theme';
  import { ThemeColors } from '@/constants/theme';
  import { readLockState } from '@/hooks/use-lock';
  import { PinPad } from './PinPad';

  type LockStatus = 'unlocked' | 'biometrics' | 'pin' | 'locked_out';

  function deriveInitialStatus(isEnabled: boolean, isBiometricsEnabled: boolean): LockStatus {
    if (!isEnabled) return 'unlocked';
    return isBiometricsEnabled ? 'biometrics' : 'pin';
  }

  export function LockGate({ children }: { children: React.ReactNode }) {
    const lockInit = useRef(readLockState()).current;
    const [status, setStatus] = useState<LockStatus>(() =>
      deriveInitialStatus(lockInit.isEnabled, lockInit.isBiometricsEnabled)
    );
    const [pinValue, setPinValue] = useState('');
    const [pinError, setPinError] = useState<string | undefined>();
    const [attempts, setAttempts] = useState(0);
    const [countdown, setCountdown] = useState(30);
    const lockoutEndRef = useRef<number | null>(null);

    const overlayOpacity = useSharedValue(lockInit.isEnabled ? 1 : 0);
    const [overlayMounted, setOverlayMounted] = useState(lockInit.isEnabled);
    const overlayStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.value }));

    const styles = useStyles(createStyles);
    const theme = useTheme();

    const unlock = useCallback(() => {
      setStatus('unlocked');
      // eslint-disable-next-line react-hooks/immutability
      overlayOpacity.value = withTiming(0, { duration: 300 }, (done) => {
        if (done) runOnJS(setOverlayMounted)(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Trigger biometrics whenever status enters 'biometrics'
    useEffect(() => {
      if (status !== 'biometrics') return;
      (async () => {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (!hasHardware || !isEnrolled) { setStatus('pin'); return; }
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Unlock Rallx Aware',
          cancelLabel: 'Use PIN',
          disableDeviceFallback: true,
        });
        if (result.success) { unlock(); } else { setStatus('pin'); }
      })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]);

    // 30-second lockout countdown; Date-based so it survives re-renders
    useEffect(() => {
      if (status !== 'locked_out') return;
      const interval = setInterval(() => {
        const end = lockoutEndRef.current;
        if (end === null) return;
        const remaining = Math.ceil((end - Date.now()) / 1000);
        if (remaining <= 0) {
          clearInterval(interval);
          setStatus('pin');
          setAttempts(0);
          setPinValue('');
          setPinError(undefined);
        } else {
          setCountdown(remaining);
        }
      }, 500);
      return () => clearInterval(interval);
    }, [status]);

    const handlePinChange = (v: string) => {
      setPinValue(v);
      if (pinError) setPinError(undefined);
    };

    const handlePinComplete = (entered: string) => {
      if (entered === lockInit.pin) {
        unlock();
      } else {
        const next = attempts + 1;
        setAttempts(next);
        setPinValue('');
        if (next >= 5) {
          lockoutEndRef.current = Date.now() + 30_000;
          setCountdown(30);
          setStatus('locked_out');
        } else {
          setPinError(
            `Incorrect PIN. ${5 - next} attempt${5 - next === 1 ? '' : 's'} remaining.`
          );
        }
      }
    };

    return (
      <>
        {children}
        {overlayMounted && (
          <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}>
            <View style={styles.content}>
              <Text style={styles.appName}>Rallx Aware</Text>

              {status === 'biometrics' && (
                <Text style={styles.subtitle}>Verifying biometrics…</Text>
              )}

              {status === 'locked_out' && (
                <Text style={[styles.subtitle, { color: theme.colors.error }]}>
                  Too many attempts. Try again in {countdown}s.
                </Text>
              )}

              {(status === 'pin' || status === 'biometrics') && (
                <PinPad
                  value={pinValue}
                  onChange={handlePinChange}
                  onComplete={handlePinComplete}
                  disabled={status === 'biometrics'}
                  error={pinError}
                />
              )}

              {status === 'pin' && lockInit.isBiometricsEnabled && (
                <Pressable style={styles.bioBtn} onPress={() => setStatus('biometrics')}>
                  <Text style={[styles.bioBtnTxt, { color: theme.accent }]}>
                    Use Fingerprint / Face
                  </Text>
                </Pressable>
              )}
            </View>
          </Animated.View>
        )}
      </>
    );
  }

  const createStyles = (C: ThemeColors) => StyleSheet.create({
    overlay: { backgroundColor: C.bg, zIndex: 9999 },
    content: {
      flex: 1, alignItems: 'center', justifyContent: 'center',
      gap: 28, paddingHorizontal: 24,
    },
    appName: { fontSize: 28, fontWeight: '800', color: C.onSurface, letterSpacing: -0.5 },
    subtitle: { fontSize: 15, color: C.onVar, marginTop: -12, textAlign: 'center' },
    bioBtn: { paddingVertical: 8 },
    bioBtnTxt: { fontSize: 15, fontWeight: '600' },
  });
  ```

---

### Task 5: Wire LockGate into `src/app/_layout.tsx`

**Files:**
- Modify: `src/app/_layout.tsx`

- [ ] **Step 1: Add the import**

  In `src/app/_layout.tsx`, add this import after the last existing import line:

  ```tsx
  import { LockGate } from '@/features/lock/LockGate';
  ```

- [ ] **Step 2: Wrap AppShell**

  Inside `RootLayout`'s return, find:

  ```tsx
                <NotificationSetup />
                <AppShell />
  ```

  Replace with:

  ```tsx
                <LockGate>
                  <NotificationSetup />
                  <AppShell />
                </LockGate>
  ```

- [ ] **Step 3: Manual verification — no lock set**

  Run: `pnpm run android`

  Expected: App opens normally, no overlay, all 5 tabs work. (`lock_enabled` is absent in MMKV → `readLockState()` returns `isEnabled: false` → `overlayMounted` starts as `false`.)

---

### Task 6: Create `src/features/lock/LockSetupSheet.tsx`

**Files:**
- Create: `src/features/lock/LockSetupSheet.tsx`

Two flows driven by `isEnabled` from `useLock()`:
- **Setup** (lock off): `enter` → `confirm` → `bio` (if device supports it) → save
- **Disable** (lock on): `verify` → clearAll

- [ ] **Step 1: Create the file**

  Create `src/features/lock/LockSetupSheet.tsx`:

  ```tsx
  import { useState, useEffect } from 'react';
  import { View, Text, Pressable, StyleSheet } from 'react-native';
  import * as LocalAuthentication from 'expo-local-authentication';
  import { Sheet } from '@/components/Sheet';
  import { Icon } from '@/components/Icon';
  import { Toggle } from '@/components/Toggle';
  import { PinPad } from './PinPad';
  import { useLock } from '@/hooks/use-lock';
  import { ThemeColors, cardStyle } from '@/constants/theme';
  import { useTheme, useStyles } from '@/hooks/use-theme';

  type Step = 'enter' | 'confirm' | 'bio' | 'verify';

  interface Props { open: boolean; onClose: () => void; }

  export function LockSetupSheet({ open, onClose }: Props) {
    const styles = useStyles(createStyles);
    const theme = useTheme();
    const { isEnabled, pin, setPin, setEnabled, setBiometrics, clearAll } = useLock();

    const [step, setStep] = useState<Step>('enter');
    const [pinValue, setPinValue] = useState('');
    const [firstPin, setFirstPin] = useState('');
    const [enableBio, setEnableBio] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const [deviceHasBio, setDeviceHasBio] = useState(false);

    // Reset each time the sheet opens
    useEffect(() => {
      if (!open) return;
      setPinValue('');
      setFirstPin('');
      setError(undefined);
      setEnableBio(false);
      setStep(isEnabled ? 'verify' : 'enter');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    // Check device biometrics support once on mount
    useEffect(() => {
      (async () => {
        const has = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        setDeviceHasBio(has && enrolled);
      })();
    }, []);

    const handlePinChange = (v: string) => {
      setPinValue(v);
      if (error) setError(undefined);
    };

    const handlePinComplete = (entered: string) => {
      if (step === 'verify') {
        if (entered === pin) {
          clearAll();
          onClose();
        } else {
          setPinValue('');
          setError('Incorrect PIN.');
        }
        return;
      }

      if (step === 'enter') {
        setFirstPin(entered);
        setPinValue('');
        setStep('confirm');
        return;
      }

      if (step === 'confirm') {
        if (entered !== firstPin) {
          setPinValue('');
          setFirstPin('');
          setStep('enter');
          setError("PINs don't match. Try again.");
          return;
        }
        if (deviceHasBio) {
          setPinValue('');
          setStep('bio');
        } else {
          setPin(entered);
          setBiometrics(false);
          setEnabled(true);
          onClose();
        }
      }
    };

    const handleEnableLock = () => {
      setPin(firstPin);
      setBiometrics(enableBio);
      setEnabled(true);
      onClose();
    };

    const TITLES: Record<Step, string> = {
      enter: 'Set PIN',
      confirm: 'Confirm PIN',
      bio: 'Biometric Unlock',
      verify: 'Disable App Lock',
    };
    const SUBTITLES: Record<Step, string> = {
      enter: 'Choose a 4-digit PIN to lock the app.',
      confirm: 'Re-enter your PIN to confirm.',
      bio: 'Optionally enable fingerprint or face unlock.',
      verify: 'Enter your current PIN to disable app lock.',
    };

    return (
      <Sheet open={open} onClose={onClose} maxH={640}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>{TITLES[step]}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={22} color={theme.colors.onVar} />
            </Pressable>
          </View>
          <Text style={styles.subtitle}>{SUBTITLES[step]}</Text>

          {step !== 'bio' && (
            <View style={styles.padWrap}>
              <PinPad
                value={pinValue}
                onChange={handlePinChange}
                onComplete={handlePinComplete}
                error={error}
              />
            </View>
          )}

          {step === 'bio' && (
            <View style={styles.bioSection}>
              <View style={[cardStyle(theme), styles.bioRow]}>
                <Text style={styles.bioLabel}>Use fingerprint / face</Text>
                <Toggle
                  on={enableBio}
                  accent={theme.accent}
                  onPress={() => setEnableBio((v) => !v)}
                />
              </View>
              <Text style={styles.bioHint}>
                If you forget your PIN, you'll need to reinstall the app to regain access.
              </Text>
              <Pressable
                style={[styles.enableBtn, { backgroundColor: theme.accent }]}
                onPress={handleEnableLock}
              >
                <Text style={styles.enableBtnTxt}>Enable Lock</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Sheet>
    );
  }

  const createStyles = (C: ThemeColors) => StyleSheet.create({
    container: { paddingHorizontal: 20, paddingBottom: 32 },
    header: {
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', marginBottom: 4,
    },
    title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
    closeBtn: {
      width: 40, height: 40,
      alignItems: 'center', justifyContent: 'center', marginRight: -10,
    },
    subtitle: { fontSize: 14, color: C.onVar, marginBottom: 20 },
    padWrap: { alignItems: 'center', paddingTop: 8, paddingBottom: 16 },
    bioSection: { gap: 16, paddingTop: 8 },
    bioRow: {
      padding: 16, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'space-between',
    },
    bioLabel: { fontSize: 15, fontWeight: '600', color: C.onSurface },
    bioHint: { fontSize: 12.5, color: C.onVar, lineHeight: 18 },
    enableBtn: {
      paddingVertical: 14, borderRadius: 14,
      alignItems: 'center', marginTop: 4,
    },
    enableBtnTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
  });
  ```

---

### Task 7: Wire LockSetupSheet into `src/features/settings/SettingsScreen.tsx`

**Files:**
- Modify: `src/features/settings/SettingsScreen.tsx`

- [ ] **Step 1: Add imports**

  Add these two lines to the imports block at the top of `SettingsScreen.tsx`:

  ```tsx
  import { LockSetupSheet } from '@/features/lock/LockSetupSheet';
  import { useLock } from '@/hooks/use-lock';
  ```

- [ ] **Step 2: Add hook and state inside `SettingsScreen()`**

  After the existing `useState` declarations (e.g., after `const [backupSheet, setBackupSheet] = useState(false);`), add:

  ```tsx
  const [lockSheet, setLockSheet] = useState(false);
  const { isEnabled: lockEnabled, isBiometricsEnabled: lockBio } = useLock();
  ```

- [ ] **Step 3: Compute the lock sub-label**

  After the `defLabel` line, add:

  ```tsx
  const lockLabel = !lockEnabled ? 'Off' : lockBio ? 'PIN + Fingerprint' : 'PIN';
  ```

- [ ] **Step 4: Add Security section before the Data section**

  In the `ScrollView`, find:

  ```tsx
          <SectionLabel accent={theme.accent}>Data</SectionLabel>
  ```

  Insert this block immediately before it:

  ```tsx
          <SectionLabel accent={theme.accent}>Security</SectionLabel>
          <Pressable onPress={() => setLockSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
            <RowText label="App Lock" sub={lockLabel} />
            <Icon name="chevR" size={20} color={theme.colors.onFaint} />
          </Pressable>

  ```

- [ ] **Step 5: Add the sheet to the sheet renders**

  After `<BackupSheet open={backupSheet} onClose={() => setBackupSheet(false)} />`, add:

  ```tsx
        <LockSetupSheet open={lockSheet} onClose={() => setLockSheet(false)} />
  ```

- [ ] **Step 6: Manual verification — full end-to-end flow**

  Run: `pnpm run android`

  Test each scenario:

  1. **Default state:** Settings → Security → App Lock shows "Off".

  2. **Setup with no biometrics** (or on emulator with no enrolled fingerprint):
     - Tap App Lock → sheet opens titled "Set PIN"
     - Enter 4 digits → moves to "Confirm PIN"
     - Enter same 4 digits → lock is enabled, sheet closes
     - Settings row now shows "PIN"
     - Kill the app and reopen → PIN overlay appears, correct PIN unlocks, wrong PIN shows error

  3. **Setup with biometrics** (on a device with enrolled fingerprint):
     - Same as above, but after confirming PIN the sheet shows "Biometric Unlock" step with a toggle and "Enable Lock" button
     - Toggle on → tap "Enable Lock"
     - Settings row shows "PIN + Fingerprint"
     - Kill and reopen → biometric prompt fires automatically; cancelling shows PIN pad with "Use Fingerprint / Face" button

  4. **Lockout:**
     - Enter 5 wrong PINs in a row → "Too many attempts. Try again in 30s." countdown appears
     - After 30 seconds → PIN pad re-enabled

  5. **Disable lock:**
     - While locked, unlock with correct PIN
     - Settings → App Lock (shows "PIN" or "PIN + Fingerprint") → tap → "Disable App Lock" sheet
     - Enter current PIN → lock disabled, sheet closes
     - App Lock sub-label returns to "Off"
     - Kill and reopen → no overlay
