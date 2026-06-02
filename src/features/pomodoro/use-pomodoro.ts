import { useState, useEffect, useRef } from 'react';

interface PomodoroConfig { work: number; brk: number; cycles: number; }

export function usePomodoro() {
  const [config, setConfig] = useState<PomodoroConfig>({ work: 25, brk: 5, cycles: 4 });
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [cycle, setCycle] = useState(1);
  const [total, setTotal] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(24 * 60 + 32);
  const [running, setRunning] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) { if (intervalRef.current) clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s > 1) return s - 1;
        setPhase((ph) => {
          if (ph === 'work') {
            setTotal(config.brk * 60);
            setTimeout(() => setSecondsLeft(config.brk * 60), 0);
            return 'break';
          }
          setCycle((c) => Math.min(config.cycles, c + 1));
          setTotal(config.work * 60);
          setTimeout(() => setSecondsLeft(config.work * 60), 0);
          return 'work';
        });
        return 0;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, config]);

  const toggle = () => setRunning((r) => !r);
  const restart = () => {
    const dur = (phase === 'work' ? config.work : config.brk) * 60;
    setTotal(dur); setSecondsLeft(dur); setRunning(true);
  };
  const stop = () => {
    setPhase('work'); setCycle(1);
    setTotal(config.work * 60); setSecondsLeft(config.work * 60); setRunning(false);
  };
  const apply = (cfg: PomodoroConfig) => {
    setConfig(cfg); setPhase('work'); setCycle(1);
    setTotal(cfg.work * 60); setSecondsLeft(cfg.work * 60); setRunning(false);
  };

  return { config, phase, cycle, totalCycles: config.cycles, total, secondsLeft, running, toggle, restart, stop, apply };
}
