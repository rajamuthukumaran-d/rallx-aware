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
      data: { type: 'pomodoro' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(endTime),
    },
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
    storage.remove(K.notifId);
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

  // Interval tick — recomputes remaining from endTime on each fire to eliminate
  // JS thread drift that would otherwise cause a ~5s gap before the notification.
  useEffect(() => {
    if (!running) { stopInterval(); return; }
    intervalRef.current = setInterval(() => {
      const remaining = Math.floor((m.current.endTime - Date.now()) / 1000);
      if (remaining > 0) {
        m.current.secondsLeft = remaining;
        setSecondsLeft(remaining);
        return;
      }
      // Phase complete: stop ticking and advance phase.
      // Do NOT cancel the notification here — let the OS deliver it as the alert.
      // cancelNotif is only called on explicit user interruptions (pause/stop/restart/apply).
      stopInterval();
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
    let id: string | null = null;
    try {
      id = await scheduleNotif(m.current.phase, endTime);
    } catch {
      // Notification permission denied or unavailable — timer still runs without background alert
    }
    m.current.notifId     = id;
    m.current.endTime     = endTime;
    m.current.running     = true;
    m.current.secondsLeft = seconds;
    storage.set(K.running,  'true');
    storage.set(K.endTime,  String(endTime));
    storage.set(K.phase,    m.current.phase);
    storage.set(K.cycle,    String(m.current.cycle));
    storage.set(K.config,   JSON.stringify(m.current.config));
    if (id) storage.set(K.notifId, id);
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
