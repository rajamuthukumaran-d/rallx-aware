# App Lock Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend `LockSetupSheet` so that when App Lock is already enabled, the user can verify their PIN and then change their PIN, toggle biometrics, or disable App Lock — all from the same sheet.

**Architecture:** Expand the existing step machine in `LockSetupSheet.tsx` from 4 steps to 7 by adding `manage`, `change_enter`, and `change_confirm`. The `verify` step's success handler now navigates to `manage` instead of disabling the lock. No new files or hooks needed — `useLock()` already exposes all required setters.

**Tech Stack:** React Native, Expo, TypeScript, `expo-local-authentication`, MMKV via `use-lock.ts`.

> **Note:** No test suite is configured in this project (see CLAUDE.md). TDD steps are replaced with manual verification instructions using the Expo dev server.

---

### Task 1: Extend Step type, TITLES, and SUBTITLES

**Files:**
- Modify: `src/features/lock/LockSetupSheet.tsx:12-13` (Step type) and lines 97–108 (TITLES/SUBTITLES)

- [ ] **Step 1: Update the `Step` type**

Replace line 12:
```ts
type Step = 'enter' | 'confirm' | 'bio' | 'verify';
```
With:
```ts
type Step = 'enter' | 'confirm' | 'bio' | 'verify' | 'manage' | 'change_enter' | 'change_confirm';
```

- [ ] **Step 2: Update TITLES and SUBTITLES maps**

Replace the `TITLES` and `SUBTITLES` constants (lines 97–108):
```ts
const TITLES: Record<Step, string> = {
  enter: 'Set PIN',
  confirm: 'Confirm PIN',
  bio: 'Biometric Unlock',
  verify: 'Manage App Lock',
  manage: 'App Lock',
  change_enter: 'Change PIN',
  change_confirm: 'Change PIN',
};
const SUBTITLES: Record<Step, string> = {
  enter: 'Choose a 4-digit PIN to lock the app.',
  confirm: 'Re-enter your PIN to confirm.',
  bio: 'Optionally enable fingerprint or face unlock.',
  verify: 'Enter your PIN to continue.',
  manage: 'Manage your PIN and biometric settings.',
  change_enter: 'Enter a new 4-digit PIN.',
  change_confirm: 'Re-enter your new PIN to confirm.',
};
```

- [ ] **Step 3: Verify TypeScript compiles with no new errors**

Run: `pnpm run lint`

Expected: no errors referencing `Step` type or the TITLES/SUBTITLES maps.

---

### Task 2: Update `handlePinComplete` for all steps

**Files:**
- Modify: `src/features/lock/LockSetupSheet.tsx` — the `handlePinComplete` function (lines 57–87)

- [ ] **Step 1: Change the `verify` branch to navigate to `manage`**

Currently the `verify` branch calls `clearAll()` + `onClose()`. Replace it so a correct PIN advances to the manage screen:

```ts
const handlePinComplete = (entered: string) => {
  if (step === 'verify') {
    if (entered === pinRef.current) {
      setForm(f => ({ ...f, step: 'manage', pinValue: '', error: undefined }));
    } else {
      setForm(f => ({ ...f, pinValue: '', error: 'Incorrect PIN.' }));
    }
    return;
  }

  if (step === 'enter') {
    setForm(f => ({ ...f, firstPin: entered, pinValue: '', step: 'confirm' }));
    return;
  }

  if (step === 'confirm') {
    if (entered !== firstPin) {
      setForm(f => ({ ...f, pinValue: '', firstPin: '', step: 'enter', error: "PINs don't match. Try again." }));
      return;
    }
    if (deviceHasBio) {
      setForm(f => ({ ...f, pinValue: '', step: 'bio' }));
    } else {
      setPin(entered);
      setBiometrics(false);
      setEnabled(true);
      onClose();
    }
    return;
  }

  if (step === 'change_enter') {
    setForm(f => ({ ...f, firstPin: entered, pinValue: '', step: 'change_confirm' }));
    return;
  }

  if (step === 'change_confirm') {
    if (entered !== firstPin) {
      setForm(f => ({ ...f, pinValue: '', firstPin: '', step: 'change_enter', error: "PINs don't match. Try again." }));
      return;
    }
    setPin(entered);
    onClose();
  }
};
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `pnpm run lint`

Expected: no errors in `handlePinComplete`.

---

### Task 3: Update render — PinPad visibility and manage screen

**Files:**
- Modify: `src/features/lock/LockSetupSheet.tsx` — render section (lines 121–154) and `createStyles`

- [ ] **Step 1: Update the PinPad visibility condition**

Change the PinPad wrapper from:
```tsx
{step !== 'bio' && (
```
To:
```tsx
{step !== 'bio' && step !== 'manage' && (
```

- [ ] **Step 2: Add the manage screen render block**

Add this block immediately after the existing `{step === 'bio' && ( ... )}` block (before the closing `</View>` of the container):

```tsx
{step === 'manage' && (
  <View style={styles.bioSection}>
    {deviceHasBio && (
      <View style={[cardStyle(theme), styles.bioRow]}>
        <Text style={styles.bioLabel}>Fingerprint / Face</Text>
        <Toggle
          on={isBiometricsEnabled}
          accent={theme.accent}
          onPress={() => setBiometrics(!isBiometricsEnabled)}
        />
      </View>
    )}
    <Pressable
      style={[cardStyle(theme), styles.bioRow, styles.manageActionRow]}
      onPress={() => setForm(f => ({ ...f, step: 'change_enter', pinValue: '', firstPin: '', error: undefined }))}
      accessibilityRole="button"
      accessibilityLabel="Change PIN"
    >
      <Text style={styles.bioLabel}>Change PIN</Text>
      <Icon name="chevR" size={20} color={theme.colors.onFaint} />
    </Pressable>
    <Text style={styles.bioHint}>
      {"If you forget your PIN, you'll need to reinstall the app to regain access."}
    </Text>
    <Pressable
      style={[styles.enableBtn, { backgroundColor: theme.colors.error }]}
      onPress={() => { clearAll(); onClose(); }}
      accessibilityRole="button"
      accessibilityLabel="Disable App Lock"
    >
      <Text style={styles.enableBtnTxt}>Disable App Lock</Text>
    </Pressable>
  </View>
)}
```

- [ ] **Step 3: Add `manageActionRow` to `createStyles`**

In the `createStyles` function, add after the `bioRow` entry:
```ts
manageActionRow: { width: '100%' },
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `pnpm run lint`

Expected: no errors.

---

### Task 4: Manual verification

**Files:** None — testing only.

- [ ] **Step 1: Start the dev server**

Run: `pnpm run android`

- [ ] **Step 2: Verify setup flow (lock not yet enabled)**

1. Go to Settings → Security → App Lock.
2. Sheet opens at "Set PIN" — enter a 4-digit PIN.
3. "Confirm PIN" step appears — re-enter the same PIN.
4. If device has biometrics: "Biometric Unlock" step appears with toggle. Enable or skip.
5. Lock is now enabled. Settings row shows "PIN" or "PIN + Fingerprint".

- [ ] **Step 3: Verify manage flow — verify PIN gate**

1. Tap "App Lock" in Settings.
2. Sheet opens with title "Manage App Lock" and subtitle "Enter your PIN to continue."
3. Enter a wrong PIN → error "Incorrect PIN." appears, field clears.
4. Enter the correct PIN → sheet advances to "App Lock" manage screen.

- [ ] **Step 4: Verify biometrics toggle on manage screen**

1. On the manage screen, confirm the "Fingerprint / Face" toggle row is visible (only if device has biometrics enrolled).
2. Tap the toggle — it flips state immediately.
3. Close the sheet. Settings row reflects the updated biometrics state ("PIN" vs "PIN + Fingerprint").
4. Reopen sheet, verify PIN → toggle shows the saved state.

- [ ] **Step 5: Verify Change PIN flow**

1. On the manage screen, tap "Change PIN".
2. Sheet advances to "Change PIN" / "Enter a new 4-digit PIN."
3. Enter a new PIN → "Re-enter your new PIN to confirm." step.
4. Enter mismatched PIN → error "PINs don't match. Try again." returns to `change_enter`.
5. Enter matching new PIN → sheet closes.
6. Lock the app (background + reopen). Verify the new PIN unlocks and the old PIN does not.

- [ ] **Step 6: Verify Disable App Lock**

1. Tap "App Lock" → verify PIN → manage screen.
2. Tap "Disable App Lock" (red button) → sheet closes.
3. Settings row shows "Off". App no longer shows lock screen on next open.
