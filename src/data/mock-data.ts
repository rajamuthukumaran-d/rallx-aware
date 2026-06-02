export interface Category {
  id: string;
  emoji: string;
  label: string;
  color: string;
}

export interface Activity {
  cat: string;
  ratio: number;
}

export interface Entry {
  start: string;
  end: string;
  ampm: string;
  prod: number;
  note: string;
  acts: Activity[];
}

export interface DayEntry {
  slot: string;
  prod: number;
  note: string;
  acts: Activity[];
}

export const CATEGORIES: Category[] = [
  { id: 'deep',   emoji: '💻', label: 'Deep Work',     color: '#5B8DEF' },
  { id: 'meet',   emoji: '🧑‍🤝‍🧑', label: 'Meetings',      color: '#C77DFF' },
  { id: 'email',  emoji: '📧', label: 'Email & Admin', color: '#F2A65A' },
  { id: 'review', emoji: '🔍', label: 'Code Review',   color: '#3DD6C4' },
  { id: 'learn',  emoji: '📚', label: 'Learning',      color: '#F45B8B' },
  { id: 'break',  emoji: '☕', label: 'Break',          color: '#9AA0AA' },
];

export const CAT_PALETTE = [
  '#5B8DEF','#C77DFF','#F2A65A','#3DD6C4','#F45B8B','#E8B84B','#7C9EFF','#52C77A','#FF8A65',
];

export function getCatMap(cats: Category[]): Record<string, Category> {
  return Object.fromEntries(cats.map((c) => [c.id, c]));
}

export const TODAY_ENTRIES: Entry[] = [
  { start: '8:00', end: '9:00',  ampm: 'AM', prod: 2, note: 'Coffee + inbox triage. Slow start, planned the day.',
    acts: [{ cat: 'break', ratio: 1 }] },
  { start: '9:00', end: '10:00', ampm: 'AM', prod: 5, note: 'Auth refactor — ripped out the legacy session layer. Pure flow.',
    acts: [{ cat: 'deep', ratio: 1 }] },
  { start: '10:00', end: '11:00', ampm: 'AM', prod: 4, note: 'Token middleware, then reviewed two PRs that were blocking the team.',
    acts: [{ cat: 'deep', ratio: 0.65 }, { cat: 'review', ratio: 0.35 }] },
  { start: '11:00', end: '12:00', ampm: 'PM', prod: 3, note: 'Sprint planning, with a chunk of follow-up emails after.',
    acts: [{ cat: 'meet', ratio: 0.7 }, { cat: 'email', ratio: 0.3 }] },
  { start: '12:00', end: '1:00', ampm: 'PM', prod: 1, note: 'Lunch + a walk around the block.',
    acts: [{ cat: 'break', ratio: 1 }] },
  { start: '1:00', end: '2:00',  ampm: 'PM', prod: 2, note: 'Cleared the inbox, filed the expense report.',
    acts: [{ cat: 'email', ratio: 1 }] },
  { start: '2:00', end: '3:00',  ampm: 'PM', prod: 5, note: 'Dashboard skeleton + live data binding, broke for a design sync.',
    acts: [{ cat: 'deep', ratio: 0.55 }, { cat: 'meet', ratio: 0.25 }, { cat: 'learn', ratio: 0.2 }] },
];

export const WEEK_STATS: { cat: string; hours: number; avg: number }[] = [
  { cat: 'deep',   hours: 18.5, avg: 4.4 },
  { cat: 'meet',   hours: 7.0,  avg: 3.1 },
  { cat: 'email',  hours: 5.5,  avg: 2.6 },
  { cat: 'review', hours: 4.5,  avg: 3.9 },
  { cat: 'learn',  hours: 3.0,  avg: 4.1 },
  { cat: 'break',  hours: 6.5,  avg: 2.2 },
];

export const DAY_DATA: Record<number, number> = {
  2: 4.2, 3: 3.8, 4: 2.4, 5: 4.6, 8: 4.1, 9: 3.6, 10: 2.1, 11: 4.4, 12: 3.9,
  15: 4.7, 16: 2.6, 17: 4.0, 18: 3.5, 19: 2.3, 22: 4.5, 23: 3.7, 24: 4.2,
  25: 2.2, 26: 3.9, 29: 4.3, 30: 3.6,
};

export const CALENDAR_TODAY = 23;

export const DAY_ENTRIES: DayEntry[] = [
  { slot: '9:00–10:30 AM', prod: 5, note: 'Feature work — checkout flow.',
    acts: [{ cat: 'deep', ratio: 1 }] },
  { slot: '10:30–12:00 PM', prod: 3, note: 'Standup, then design sync.',
    acts: [{ cat: 'meet', ratio: 0.6 }, { cat: 'deep', ratio: 0.4 }] },
  { slot: '1:30–3:00 PM', prod: 4, note: 'Reviewed 3 PRs, paired on the tricky one.',
    acts: [{ cat: 'review', ratio: 0.75 }, { cat: 'email', ratio: 0.25 }] },
  { slot: '3:30–5:00 PM', prod: 4, note: 'Bug bash before the release cut.',
    acts: [{ cat: 'deep', ratio: 1 }] },
];
