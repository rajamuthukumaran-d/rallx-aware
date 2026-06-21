# Pomodoro Polish — Design Spec

**Date:** 2026-06-21
**Branch:** feat/pomodora-timer-v2

---

## Scope

Four targeted improvements to the Pomodoro feature:

1. Alpha badge in the screen header (tappable, opens info dialog)
2. Hide the Pomodoro tab by default; expose it via an Experimental toggle in Settings
3. First-time info dialog explaining beta limitations and Android notification quirks
4. Fix notification firing ~5 seconds before the timer visually reaches zero

---

## 1. Alpha Badge in Header

**Goal:** Communicate clearly that Pomodoro is experimental without cluttering the UI.

**Changes:**

- `Header` component (`src/components/Header.tsx`) gains a new optional prop:
  ```ts
  titleAddon?: React.ReactNode
  ```
  Rendered in a `flexDirection: 'row'` wrapper alongside the title text, aligned vertically center. No change to the existing `action` (right slot) prop.

- `PomodoroScreen` passes a tappable pill as `titleAddon`:
  - Text: `"alpha"`
  - Style: small rounded pill, amber/orange background (`#F59E0B` or similar warm color distinct from the accent), white text, ~10px font size
  - `onPress` → opens the info dialog (see §3), always (not gated on `pomo_intro_seen`)

---

## 2. Hide Pomodoro Tab + Experimental Toggle

**Goal:** Keep the Pomodoro feature opt-in so it doesn't confuse non-experimental users.

**MMKV key:** `pomo_enabled` — boolean, default `false`

**`_layout.tsx` changes:**

- `NavBar` reads `pomo_enabled` via `usePreference(['pomo_enabled'])`.
- In the `.map()` over `TABS`, skip rendering the Pomodoro tab button when `pomo_enabled` is false.
- `<Tabs.Screen name="pomodoro" />` remains registered so the route exists and no router error is thrown if navigated to programmatically.

**`SettingsScreen` changes:**

- Add a new `SectionLabel` section: **"Experimental"** — placed before the "Data" section.
- One row: **"Pomodoro timer"**, with a `Toggle` component.
  - Sub-label: `"On"` / `"Off"` (same pattern as the Daily reminder toggle).
  - Toggling ON: sets `pomo_enabled = true`. If `pomo_intro_seen` is falsy, also triggers the info dialog immediately (so the user sees the warning the first time they enable the feature, not only when they first visit the screen).
  - Toggling OFF: sets `pomo_enabled = false`. No dialog.

---

## 3. First-Time Info Dialog

**Goal:** Inform users about the experimental nature of the Pomodoro timer and the Android notification sound limitation.

**MMKV key:** `pomo_intro_seen` — boolean, default `undefined` (treated as false)

**Show conditions:**

| Trigger | Show dialog? | Sets `pomo_intro_seen`? |
|---|---|---|
| `PomodoroScreen` mounts and `pomo_intro_seen` is falsy | Yes | Yes, on "Got it" |
| Alpha badge tapped (any time) | Yes | Only if not already set |
| Experimental toggle turned ON and `pomo_intro_seen` is falsy | Yes | Yes, on "Got it" |

**Dialog content:**

- **Title:** "Heads up — this is experimental"
- **Body:** Two paragraphs:
  1. "The Pomodoro timer is in alpha. It uses a scheduled system notification to alert you when a session ends, instead of a persistent foreground service — so it uses far fewer resources."
  2. "On Android, if there's already a Rallx notification visible in your notification drawer, the OS may suppress the alert sound for new ones. **Clear existing Rallx notifications before starting a session** if you want to hear the alarm."
- **Button:** `"Got it"` — dismisses the dialog and sets `pomo_intro_seen = true` (if not already set)

**Implementation:**

- Extracted as a shared component `PomoInfoDialog` in `src/features/pomodoro/PomoInfoDialog.tsx`.
  - Props: `visible: boolean`, `onDismiss: () => void`
  - On dismiss, the parent is responsible for setting `pomo_intro_seen`.
- `PomodoroScreen` holds `introVisible` state, shows on mount if not seen, and also on badge tap.
- `SettingsScreen` holds its own `pomoIntroVisible` state, shows when toggling Pomodoro ON and `pomo_intro_seen` is falsy.

---

## 4. Fix Notification Firing 5 Seconds Early

**Root cause:** `setInterval` in React Native's JS thread drifts a few ms per tick due to bridge overhead and Android JS thread scheduling. Over a 25-minute (1 500-tick) session, this accumulates to ~3–5 seconds. The scheduled notification fires at the precise wall-clock `endTime`, but the JS countdown is still showing ~5 seconds.

**Fix — `use-pomodoro.ts` interval tick:**

Replace the simple decrement with a wall-clock recompute on every tick:

```ts
// Before
if (m.current.secondsLeft > 1) {
  m.current.secondsLeft -= 1;
  setSecondsLeft(m.current.secondsLeft);
  return;
}

// After
const remaining = Math.floor((m.current.endTime - Date.now()) / 1000);
if (remaining > 0) {
  m.current.secondsLeft = remaining;
  setSecondsLeft(remaining);
  return;
}
```

This is the same pattern already used in the `AppState` foreground-sync handler. No other logic changes — the phase advance path, cancel-notif, and storage updates are unchanged. The interval still fires every 1 000ms (sufficient resolution for a seconds-level display).

**Edge case:** `m.current.endTime === 0` when paused. The interval does not run when `running === false` (guarded by the `if (!running)` early return in the useEffect), so this path is never hit while paused.

---

## Files Touched

| File | Change |
|---|---|
| `src/components/Header.tsx` | Add `titleAddon?: ReactNode` prop |
| `src/features/pomodoro/PomodoroScreen.tsx` | Pass alpha badge as `titleAddon`; drive `PomoInfoDialog` |
| `src/features/pomodoro/PomoInfoDialog.tsx` | New shared dialog component |
| `src/features/pomodoro/use-pomodoro.ts` | Fix interval tick to use wall-clock recompute |
| `src/features/settings/SettingsScreen.tsx` | Add Experimental section + Pomodoro toggle + `PomoInfoDialog` trigger |
| `src/app/_layout.tsx` | Filter Pomodoro tab button based on `pomo_enabled` pref |

---

## MMKV Keys Added

| Key | Type | Default | Purpose |
|---|---|---|---|
| `pomo_enabled` | boolean | `false` | Whether Pomodoro tab button is shown |
| `pomo_intro_seen` | boolean | `false` | Whether the user has acknowledged the intro dialog |
