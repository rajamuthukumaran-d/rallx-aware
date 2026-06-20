# Pomodoro Timer Improvements — Design Spec
**Date:** 2026-06-21

## Overview

Five targeted improvements to the Pomodoro tab: fixing the auto-start bug, pausing between phases, playing a bell sound on session end, fixing the Break increment step, and persisting timer state across minimize/screen-off using MMKV timestamps + expo-notifications.

---

## Change 1 — No Auto-Start on Tab Navigation

**Problem:** `use-pomodoro.ts` initialises `running` as `true` and `secondsLeft` as `24 * 60 + 32` (a stale hardcoded value), causing the timer to start ticking the moment the user navigates to the tab.

**Fix:** Initialise `running = false` and `secondsLeft = config.work * 60` (25 × 60 = 1500).

**Files:** `src/features/pomodoro/use-pomodoro.ts`

---

## Change 2 — Pause After Session Ends

**Problem:** When the countdown reaches 0 the hook immediately switches phase and keeps `running = true`, auto-starting the next phase.

**Fix:** When `secondsLeft` reaches 0:
1. Advance `phase` (work → break, break → work) and increment `cycle` if applicable.
2. Reset `secondsLeft` to the duration of the **new** phase.
3. Set `running = false` — the user must press play to begin the next phase.

**Files:** `src/features/pomodoro/use-pomodoro.ts`

---

## Change 3 — Bell Sound on Session End

**Dependency:** Install `expo-av` (`pnpm add expo-av`). No native rebuild required for managed workflow.

**Approach:**
- `use-pomodoro.ts` accepts an optional `onSessionEnd?: () => void` callback parameter.
- The hook calls `onSessionEnd()` whenever a phase completes (at the point `secondsLeft` reaches 0, before resetting).
- `PomodoroScreen.tsx` creates an `Audio.Sound` instance loaded from `require('@/assets/audio/bell.mp3')` and passes `sound.replayAsync` as `onSessionEnd`.
- Sound is loaded once on mount and unloaded on unmount.
- When the app is in the **background**, the scheduled local notification carries its own notification sound (the default system sound; the bell.mp3 is foreground-only since background audio requires additional permissions not scoped here).

**Files:** `src/features/pomodoro/use-pomodoro.ts`, `src/features/pomodoro/PomodoroScreen.tsx`

---

## Change 4 — Break Increment by 5

**Problem:** The Break `Stepper` in settings uses `step={1}` and `min={1}`, while Work already uses `step={5}` and `min={5}`.

**Fix:** Change Break stepper to `step={5}` and `min={5}` (max stays 30).

**Files:** `src/features/pomodoro/PomoSettingsSheet.tsx` (line 32)

---

## Change 5 — Persist Timer Across Minimize / Screen-Off (Level B)

### Strategy

Use absolute timestamps + MMKV so the timer survives JS thread suspension (screen off, app minimized). Use `expo-notifications` local notifications (already installed) to alert the user when a session ends while in background.

**Accepted limitation:** If the user closes/kills the app while the timer is running, the scheduled notification will still fire because Android kills the process before JS can cancel it. This matches standard Pomodoro app behaviour.

### MMKV Keys

| Key | Type | Description |
|---|---|---|
| `pomo_config` | JSON string | `{work, brk, cycles}` |
| `pomo_phase` | `'work' \| 'break'` | Current phase |
| `pomo_cycle` | number | Current cycle index |
| `pomo_running` | `'true' \| 'false'` | Whether the timer was running |
| `pomo_end_time` | number (ms) | Absolute epoch when current phase ends (only valid when running) |
| `pomo_seconds_left` | number | Remaining seconds when paused |

### Lifecycle

**On timer start / resume:**
1. Compute `endTime = Date.now() + secondsLeft * 1000`.
2. Persist `pomo_running = 'true'`, `pomo_end_time`, `pomo_phase`, `pomo_cycle`, `pomo_config` to MMKV.
3. Schedule a local notification via `expo-notifications` with trigger `{ date: new Date(endTime) }` and save the notification ID to cancel later.

**On timer pause / stop / apply-settings:**
1. Persist `pomo_running = 'false'`, `pomo_seconds_left = secondsLeft`.
2. Cancel the scheduled notification by its saved ID.

**On mount (cold start / tab navigation):**
1. Read all `pomo_*` keys from MMKV.
2. If `pomo_running === 'true'` and `pomo_end_time` exists:
   - Compute `remaining = Math.floor((pomo_end_time - Date.now()) / 1000)`.
   - If `remaining > 0`: restore timer at `remaining` seconds, start ticking.
   - If `remaining <= 0`: session already ended while away — call `onSessionEnd`, advance phase, set paused.
3. If `pomo_running !== 'true'`: restore `pomo_seconds_left`, paused state.
4. If no MMKV keys exist: use defaults (25 min work, paused).

**On `AppState` change to `'active'`:**
- If timer is running: re-sync `secondsLeft` from `pomo_end_time` to absorb any clock drift.
- If `endTime` is already past: trigger session-end logic (advance phase, pause, call `onSessionEnd`).

**Notification content:**
- Work phase ends → "Break time! 🍵 Your work session is complete."
- Break phase ends → "Back to work! Your break is over."

### Notification Handler

Set `expo-notifications` foreground handler to suppress the notification when the app is active (since we handle it in-app with the bell sound).

**Files:** `src/features/pomodoro/use-pomodoro.ts`

---

## Summary of File Changes

| File | Change type |
|---|---|
| `src/features/pomodoro/use-pomodoro.ts` | Major refactor |
| `src/features/pomodoro/PomodoroScreen.tsx` | Audio wiring |
| `src/features/pomodoro/PomoSettingsSheet.tsx` | One-line fix |
| `package.json` / `pnpm-lock.yaml` | Add `expo-av` |
