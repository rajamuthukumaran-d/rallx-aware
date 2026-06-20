# Pomodoro Timer Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 4 Pomodoro timer issues: no auto-start, pause after session ends, Break increment by 5, and persist timer state across minimize/screen-off using MMKV + expo-notifications.

**Architecture:** `use-pomodoro.ts` is completely rewritten to use a mutable ref (`m`) as the source of truth for interval/AppState callbacks (avoiding stale closures), with React state used only for rendering. On start/resume, an absolute `endTime` timestamp is saved to MMKV and a local notification is scheduled; on pause/stop, the notification is cancelled and remaining seconds are saved to MMKV. `AppState` listener re-syncs the countdown when the app returns to foreground.

**Tech Stack:** React Native, MMKV (`@/storage`), `expo-notifications` (already installed), `AppState` from React Native.

## Global Constraints

- No new npm dependencies — `expo-notifications` and `react-native-mmkv` are already installed.
- Do not commit to git.
- `storage` is imported from `@/storage` — it is a MMKV instance with `.getString(key)`, `.set(key, value)`, `.delete(key)`.
- `expo-notifications` trigger accepts a `Date` object directly as a date trigger (no need for `SchedulableTriggerInputTypes.DATE` wrapper).
- No test suite exists; verification is manual via `pnpm run android`.
- Do not modify any file outside `src/features/pomodoro/`.

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/features/pomodoro/PomoSettingsSheet.tsx` | Modify line 32 | Fix Break stepper step/min |
| `src/features/pomodoro/use-pomodoro.ts` | Full rewrite | All timer logic, MMKV persistence, notifications |

---

## Task 1: Fix Break Stepper Increment

**Files:**
- Modify: `src/features/pomodoro/PomoSettingsSheet.tsx:32`

**Interfaces:**
- Produces: Break stepper with `step={5}` and `min={5}` instead of `step={1}` and `min={1}`

- [ ] **Step 1: Open the file and locate the Break stepper**

  Open `src/features/pomodoro/PomoSettingsSheet.tsx`. Line 32 reads:
  ```tsx
  <Stepper label="Break" unit="min" value={brk} setValue={setBrk} min={1} max={30} step={1} />
  ```

- [ ] **Step 2: Apply the fix**

  Replace line 32 with:
  ```tsx
  <Stepper label="Break" unit="min" value={brk} setValue={setBrk} min={5} max={30} step={5} />
  ```

- [ ] **Step 3: Verify manually**

  Run `pnpm run android`, navigate to Pomodoro → tap the settings icon → tap `+` and `−` on the Break row. Each press should move by 5 minutes (5 → 10 → 15...).

---

## Task 2: Rewrite use-pomodoro.ts

Implements all remaining changes: no auto-start on mount, pause after session ends, MMKV persistence of timer state, and expo-notifications scheduling for background alerts.

**Files:**
- Modify: `src/features/pomodoro/use-pomodoro.ts`

**Interfaces:**
- Consumes: `storage` from `@/storage`, `* as Notifications` from `expo-notifications`, `AppState` from `react-native`
- Produces: same public API as before — `{ config, phase, cycle, totalCycles, total, secondsLeft, running, toggle, restart, stop, apply }` — so `PomodoroScreen.tsx` requires zero changes.

- [ ] **Step 1: Replace the entire file with the new implementation**

  Write `src/features/pomodoro/use-pomodoro.ts`:

  ```typescript
  import { useState, useEffect, useRef, useCallback } from 'react';
  import { AppState, AppStateStatus } from 'react-native';
  import * as Notifications from 'expo-notifications';
  import { storage } from '@/storage';

  interface PomodoroConfig { work: number; brk: number; cycles: number; }

  const K = {
    config:      'pomo_config',
    phase:       'pomo_phase',
    cycle:       'pomo_cycle',
    running:     'pomo_running',
    endTime:     'pomo_end_time',
    secondsLeft: 'pomo_seconds_left',
    notifId:     'pomo_notif_id',
  } as const;

  const DEFAULT_CONFIG: PomodoroConfig = { work: 25, brk: 5, cycles: 4 };

  function phaseDur(phase: 'work' | 'break', cfg: PomodoroConfig): number {
    return (phase === 'work' ? cfg.work : cfg.brk) * 60;
  }

  function advance(phase: 'work' | 'break', cycle: number, cfg: PomodoroConfig) {
    const nextPhase: 'work' | 'break' = phase === 'work' ? 'break' : 'work';
    const nextCycle = phase === 'break' ? Math.min(cfg.cycles, cycle + 1) : cycle;
    return { nextPhase, nextCycle, nextSeconds: phaseDur(nextPhase, cfg) };
  }

  function loadState() {
    const cfgStr = storage.getString(K.config);
    const cfg: PomodoroConfig = cfgStr ? JSON.parse(cfgStr) : DEFAULT_CONFIG;
    const phase = (storage.getString(K.phase) as 'work' | 'break') ?? 'work';
    const cycle = Number(storage.getString(K.cycle) ?? '1');
    const wasRunning = storage.getString(K.running) === 'true';
    const endTime = Number(storage.getString(K.endTime) ?? '0');
    const savedLeft = Number(storage.getString(K.secondsLeft) ?? String(phaseDur(phase, cfg)));
    const notifId = storage.getString(K.notifId) ?? null;

    if (wasRunning && endTime > 0) {
      const remaining = Math.floor((endTime - Date.now()) / 1000);
      if (remaining > 0) {
        return { cfg, phase, cycle, secondsLeft: remaining, running: true, endTime, notifId };
      }
      // Session ended while app was away — advance to next phase, start paused
      const { nextPhase, nextCycle, nextSeconds } = advance(phase, cycle, cfg);
      return { cfg, phase: nextPhase, cycle: nextCycle, secondsLeft: nextSeconds, running: false, endTime: 0, notifId: null };
    }

    return { cfg, phase, cycle, secondsLeft: savedLeft, running: false, endTime: 0, notifId };
  }

  async function scheduleNotif(phase: 'work' | 'break', endTime: number): Promise<string> {
    return Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rallx Aware',
        body: phase === 'work'
          ? 'Work session complete. Time for a break!'
          : 'Break over. Ready to focus?',
      },
      trigger: new Date(endTime),
    });
  }

  export function usePomodoro() {
    const [init] = useState(loadState);

    const [config, setConfig]           = useState<PomodoroConfig>(init.cfg);
    const [phase, setPhase]             = useState<'work' | 'break'>(init.phase);
    const [cycle, setCycle]             = useState(init.cycle);
    const [secondsLeft, setSecondsLeft] = useState(init.secondsLeft);
    const [running, setRunning]         = useState(init.running);
    const [total, setTotal]             = useState(phaseDur(init.phase, init.cfg));

    // Mutable box — interval and AppState callbacks read/write here to avoid stale closures
    const m = useRef({
      phase:       init.phase,
      cycle:       init.cycle,
      config:      init.cfg,
      running:     init.running,
      secondsLeft: init.secondsLeft,
      endTime:     init.endTime,
      notifId:     init.notifId,
    });

    // Keep mutable box in sync with state changes from outside (apply / stop)
    useEffect(() => { m.current.phase   = phase;   }, [phase]);
    useEffect(() => { m.current.cycle   = cycle;   }, [cycle]);
    useEffect(() => { m.current.config  = config;  }, [config]);
    useEffect(() => { m.current.running = running; }, [running]);

    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const stopInterval = useCallback(() => {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    }, []);

    const cancelNotif = useCallback(() => {
      if (!m.current.notifId) return;
      Notifications.cancelScheduledNotificationAsync(m.current.notifId).catch(() => {});
      storage.delete(K.notifId);
      m.current.notifId = null;
    }, []);

    const doAdvancePhase = useCallback(() => {
      const { nextPhase, nextCycle, nextSeconds } = advance(
        m.current.phase, m.current.cycle, m.current.config,
      );
      m.current.phase       = nextPhase;
      m.current.cycle       = nextCycle;
      m.current.secondsLeft = nextSeconds;
      m.current.running     = false;
      m.current.endTime     = 0;
      setPhase(nextPhase);
      setCycle(nextCycle);
      setSecondsLeft(nextSeconds);
      setTotal(nextSeconds);
      setRunning(false);
      storage.set(K.phase,       nextPhase);
      storage.set(K.cycle,       String(nextCycle));
      storage.set(K.running,     'false');
      storage.set(K.secondsLeft, String(nextSeconds));
    }, []);

    // Interval tick — uses m.current as source of truth to avoid stale closures
    useEffect(() => {
      if (!running) { stopInterval(); return; }
      intervalRef.current = setInterval(() => {
        if (m.current.secondsLeft > 1) {
          m.current.secondsLeft -= 1;
          setSecondsLeft(m.current.secondsLeft);
          return;
        }
        // Phase complete: stop ticking, cancel notification, advance phase (paused)
        stopInterval();
        cancelNotif();
        doAdvancePhase();
      }, 1000);
      return stopInterval;
    }, [running, stopInterval, cancelNotif, doAdvancePhase]);

    // AppState: re-sync countdown when returning to foreground after screen-off / minimize
    useEffect(() => {
      const handler = (next: AppStateStatus) => {
        if (next !== 'active' || !m.current.running || !m.current.endTime) return;
        const remaining = Math.floor((m.current.endTime - Date.now()) / 1000);
        if (remaining <= 0) {
          stopInterval();
          cancelNotif();
          doAdvancePhase();
        } else {
          m.current.secondsLeft = remaining;
          setSecondsLeft(remaining);
        }
      };
      const sub = AppState.addEventListener('change', handler);
      return () => sub.remove();
    }, [stopInterval, cancelNotif, doAdvancePhase]);

    const doStart = useCallback(async (seconds: number) => {
      const endTime = Date.now() + seconds * 1000;
      cancelNotif();
      const id = await scheduleNotif(m.current.phase, endTime);
      m.current.notifId     = id;
      m.current.endTime     = endTime;
      m.current.running     = true;
      m.current.secondsLeft = seconds;
      storage.set(K.running,  'true');
      storage.set(K.endTime,  String(endTime));
      storage.set(K.phase,    m.current.phase);
      storage.set(K.cycle,    String(m.current.cycle));
      storage.set(K.config,   JSON.stringify(m.current.config));
      storage.set(K.notifId,  id);
      setRunning(true);
    }, [cancelNotif]);

    const toggle = useCallback(() => {
      if (m.current.running) {
        stopInterval();
        cancelNotif();
        m.current.running = false;
        setRunning(false);
        storage.set(K.running,     'false');
        storage.set(K.secondsLeft, String(m.current.secondsLeft));
      } else {
        doStart(m.current.secondsLeft);
      }
    }, [stopInterval, cancelNotif, doStart]);

    const restart = useCallback(() => {
      const dur = phaseDur(m.current.phase, m.current.config);
      m.current.secondsLeft = dur;
      setSecondsLeft(dur);
      setTotal(dur);
      doStart(dur);
    }, [doStart]);

    const stop = useCallback(() => {
      stopInterval();
      cancelNotif();
      const dur = m.current.config.work * 60;
      m.current.phase       = 'work';
      m.current.cycle       = 1;
      m.current.secondsLeft = dur;
      m.current.running     = false;
      m.current.endTime     = 0;
      setPhase('work'); setCycle(1); setSecondsLeft(dur); setTotal(dur); setRunning(false);
      storage.set(K.running,     'false');
      storage.set(K.phase,       'work');
      storage.set(K.cycle,       '1');
      storage.set(K.secondsLeft, String(dur));
    }, [stopInterval, cancelNotif]);

    const apply = useCallback((cfg: PomodoroConfig) => {
      stopInterval();
      cancelNotif();
      const dur = cfg.work * 60;
      m.current.config      = cfg;
      m.current.phase       = 'work';
      m.current.cycle       = 1;
      m.current.secondsLeft = dur;
      m.current.running     = false;
      m.current.endTime     = 0;
      setConfig(cfg); setPhase('work'); setCycle(1); setSecondsLeft(dur); setTotal(dur); setRunning(false);
      storage.set(K.config,      JSON.stringify(cfg));
      storage.set(K.running,     'false');
      storage.set(K.phase,       'work');
      storage.set(K.cycle,       '1');
      storage.set(K.secondsLeft, String(dur));
    }, [stopInterval, cancelNotif]);

    return { config, phase, cycle, totalCycles: config.cycles, total, secondsLeft, running, toggle, restart, stop, apply };
  }
  ```

- [ ] **Step 2: Verify the app builds without TypeScript errors**

  Run:
  ```bash
  pnpm run lint
  ```
  Expected: no errors in `use-pomodoro.ts`.

- [ ] **Step 3: Verify Change 1 — no auto-start**

  Run `pnpm run android`. Navigate to the Pomodoro tab. The timer should show `25:00` and display `paused` — it must NOT start counting automatically.

- [ ] **Step 4: Verify Change 2 — pause after session ends**

  In `PomoSettingsSheet`, set Work to 1 minute. Tap play. Wait for the countdown to reach `00:00`. The timer should:
  - Switch phase pill to "Break"
  - Reset to the break duration (e.g. `05:00`)
  - Show `paused` — not auto-start the break

- [ ] **Step 5: Verify Change 4 — MMKV persistence (minimize)**

  Start a 25-minute work session (tap play). After 30 seconds, press the home button to minimize the app. Wait 20 seconds. Re-open the app. The countdown should show approximately `24:10` (not reset to 25:00).

- [ ] **Step 6: Verify Change 4 — persistence across screen-off**

  Start the timer. Lock the device (screen off) for 30 seconds. Unlock and return to the app. Countdown should reflect the elapsed time correctly.

- [ ] **Step 7: Verify Change 4 — notification fires in background**

  Set Work to 1 minute. Tap play. Press home to background the app. Wait 60 seconds. A system notification should appear: "Work session complete. Time for a break!" Open the app — timer should show the break phase, paused.
