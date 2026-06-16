# App Lock — PIN + Biometrics Design Spec

**Date:** 2026-06-15
**Branch:** feat/biomatics
**Status:** Approved

---

## Overview

Add an optional app lock that protects Rallx Aware with a 4-digit PIN and optional biometrics (fingerprint / face). The lock appears on cold start only. Biometrics is a convenience layer on top of PIN — the PIN is always required as the fallback.

---

## 1. Architecture

### Approach: Overlay Gate

A `LockGate` component renders inside `RootLayout` in `_layout.tsx`, wrapping `AppShell` with a full-screen opaque overlay whenever the app is locked. On mount it reads MMKV to determine lock state, triggers biometrics immediately if enabled, and falls back to a PIN pad. Once auth passes, the overlay fades out.

No routing changes are required. The existing tab structure is unaffected.

### New dependency

`expo-local-authentication` — Expo's built-in biometrics module. Compatible with Expo SDK 56. Install via `expo install expo-local-authentication`.

### New files

| File | Purpose |
|------|---------|
| `src/features/lock/LockGate.tsx` | Full-screen overlay, owns the lock state machine |
| `src/features/lock/PinPad.tsx` | Numeric PIN entry UI (4 dots + 3×4 keypad + delete key) |
| `src/features/lock/LockSetupSheet.tsx` | Bottom sheet for enabling / disabling app lock in Settings |
| `src/hooks/use-lock.ts` | Thin hook over MMKV for reading/writing lock preferences |

### Modified files

| File | Change |
|------|--------|
| `src/app/_layout.tsx` | Wrap `AppShell` with `<LockGate>` |
| `src/features/settings/SettingsScreen.tsx` | Add "Security" section with "App Lock" row |

---

## 2. Data Model

All stored in MMKV via the existing `storage` instance (`src/storage.ts`).

| Key | Type | Description |
|-----|------|-------------|
| `lock_enabled` | boolean | Whether app lock is active |
| `lock_pin` | string | 4-digit PIN (plain string; MMKV storage is local-device-only) |
| `lock_biometrics` | boolean | Whether biometrics shortcut is enabled |

---

## 3. Lock Gate State Machine

`LockGate` owns a `status` field with these states:

```
'checking'    reads MMKV on mount
      ↓
'unlocked'    lock_enabled = false → skip gate, render children directly
'biometrics'  lock_enabled = true AND lock_biometrics = true → trigger biometric prompt
'pin'         biometrics failed/cancelled, or biometrics disabled
'locked_out'  5 wrong PIN attempts → 30s countdown, then back to 'pin'
```

### Transitions

- `checking` → `unlocked`: `lock_enabled` is false
- `checking` → `biometrics`: `lock_enabled` true + `lock_biometrics` true + device supports it
- `checking` → `pin`: `lock_enabled` true + biometrics not enabled or not available
- `biometrics` → `unlocked`: biometric prompt succeeds
- `biometrics` → `pin`: prompt fails or user cancels
- `pin` → `unlocked`: correct PIN entered
- `pin` → `locked_out`: 5th wrong attempt
- `locked_out` → `pin`: 30s elapsed

---

## 4. UX Flows

### Cold start — biometrics enabled

1. App mounts → `LockGate` shows opaque overlay instantly (no content flash)
2. Biometric prompt appears automatically
3. Success → overlay fades out
4. Failure / cancel → PIN pad shown

### Cold start — PIN only

1. Opaque overlay shown → PIN pad displayed immediately
2. Correct 4-digit PIN → overlay fades out
3. After 5 wrong attempts → "Try again in 30s" countdown displayed
4. After countdown → PIN pad re-enabled

### Lock trigger

Cold start (app killed → reopened) only. Backgrounding does not re-lock the app.

---

## 5. Lock Screen UI

- Full-screen overlay using `C.bg` (matches app theme, light/dark/black)
- App name at top
- 4 dot indicators showing PIN entry progress
- 3×4 numeric keypad + backspace key
- "Use Fingerprint / Face" button shown only when `lock_biometrics = true` AND device supports biometrics
- No cancel or dismiss button — lock is mandatory
- Lockout state shows: "Too many attempts. Try again in Xs." with live countdown
- Countdown uses `Date`-based elapsed time (not `setInterval` only) so it survives re-renders

---

## 6. Settings Entry Point

New **Security** section in `SettingsScreen`, above the existing Data section.

Row: "App Lock" with sub-label "Off" / "PIN" / "PIN + Fingerprint" (reflects current state).

Tapping opens `LockSetupSheet`.

### LockSetupSheet — enabling lock

1. "Enter a 4-digit PIN" → user types on `PinPad`
2. "Confirm your PIN" → user types again; mismatch resets both steps with error message
3. If device has enrolled biometrics → "Use fingerprint/face to unlock?" toggle
4. "Enable Lock" button → writes MMKV keys, closes sheet

### LockSetupSheet — disabling lock

1. "Enter your current PIN to disable" → user types on `PinPad`
2. Correct PIN → clears `lock_enabled`, `lock_pin`, `lock_biometrics` from MMKV
3. Wrong PIN → shows error, allows retry (no lockout — user is already inside the app)

---

## 7. Edge Cases

| Scenario | Behavior |
|----------|----------|
| Biometrics not enrolled / not available | `expo-local-authentication` returns `NOT_ENROLLED` or `NOT_AVAILABLE`; biometrics toggle hidden during setup; status auto-transitions to `pin` at unlock |
| Device has no biometrics hardware | Same as above — feature silently becomes PIN-only |
| User cancels biometric prompt | Smooth transition to PIN pad, no error shown |
| App backgrounded during lockout | 30s countdown is `Date`-based so it continues correctly across re-renders |
| PIN forgotten | No recovery. User must reinstall. Setup sheet displays: "If you forget your PIN, you'll need to reinstall the app to regain access." |

---

## 8. Out of Scope

- Re-locking when app is backgrounded (v1.1 consideration)
- Lock after idle timeout
- iOS support (deferred to v1.1 per project scope)
- Account-based PIN recovery
