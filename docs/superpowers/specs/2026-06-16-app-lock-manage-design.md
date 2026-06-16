# App Lock Management — Design Spec

**Date:** 2026-06-16
**Status:** Approved

## Problem

When App Lock is already enabled, tapping "App Lock" in Settings only lets the user disable the lock. There is no way to change the PIN or toggle biometrics without first disabling and re-enabling the lock.

## Goal

Add a management screen inside the existing `LockSetupSheet` that — after PIN verification — lets the user:
1. Toggle biometrics on/off (if the device supports it)
2. Change their PIN
3. Disable App Lock

## Approach

Extend the existing step machine in `LockSetupSheet` from 4 to 7 steps. No new files or components needed.

## Step Machine

### Steps

| Step | Title | Subtitle |
|------|-------|----------|
| `enter` | Set PIN | Choose a 4-digit PIN to lock the app. |
| `confirm` | Confirm PIN | Re-enter your PIN to confirm. |
| `bio` | Biometric Unlock | Optionally enable fingerprint or face unlock. |
| `verify` | Manage App Lock | Enter your PIN to continue. |
| `manage` | App Lock | Manage your PIN and biometric settings. |
| `change_enter` | Change PIN | Enter a new 4-digit PIN. |
| `change_confirm` | Change PIN | Re-enter your new PIN to confirm. |

### Flow — Lock Not Enabled

```
enter → confirm → (device has bio?) → bio → close
                                    → close
```

### Flow — Lock Already Enabled

```
verify (enter current PIN)
  ↓ correct
manage
  ├─ Toggle biometrics → setBiometrics(v) immediately, stay on manage
  ├─ Change PIN → change_enter → change_confirm → setPin(newPin) → close
  └─ Disable App Lock → clearAll() → close
  
verify: wrong PIN → show error, stay on verify
change_confirm: mismatch → error, back to change_enter
```

### Initial step selection

```ts
step: isEnabled ? 'verify' : 'enter'
```

## Component Changes — `LockSetupSheet`

### Type update

```ts
type Step = 'enter' | 'confirm' | 'bio' | 'verify' | 'manage' | 'change_enter' | 'change_confirm';
```

### State

No new state fields needed. `firstPin` is reused for the change-PIN flow (stores the new PIN after `change_enter`).

### `handlePinComplete` changes

- `'verify'`: correct PIN → go to `'manage'` (previously called `clearAll()` + `onClose()`)
- `'change_enter'`: store as `firstPin`, go to `'change_confirm'`
- `'change_confirm'`: match → `setPin(entered)` + `onClose()`; mismatch → error, back to `'change_enter'`

### Render — `'manage'` step (no PinPad)

Three elements rendered inside `bioSection`-style container:

1. **Biometrics toggle row** — `cardStyle` row, label "Fingerprint / Face", inline `Toggle`. Rendered only when `deviceHasBio`. Reads `isBiometricsEnabled` from `useLock()`. On press: `setBiometrics(!isBiometricsEnabled)`.

2. **Change PIN row** — `cardStyle` pressable row with chevron icon. On press: `setForm(f => ({ ...f, step: 'change_enter', pinValue: '', firstPin: '', error: undefined }))`.

3. **Disable App Lock button** — full-width pressable, styled like the existing "Enable Lock" button but using `theme.colors.error` as background. On press: `clearAll()` + `onClose()`. Label: "Disable App Lock".

### Hint text

Below the biometrics toggle (always, on manage screen):
> "If you forget your PIN, you'll need to reinstall the app to regain access."

## No Changes Needed

- `useLock()` — already exposes `setPin`, `setBiometrics`, `clearAll`
- `LockGate` — unaffected
- `SettingsScreen` — unaffected (still opens `LockSetupSheet` for all cases)
- `PinPad` — unaffected

## Out of Scope

- Requiring a second PIN verification to disable (verify upfront covers this)
- Lockout on the verify step (same 5-attempt / 30s rule could be added later)
