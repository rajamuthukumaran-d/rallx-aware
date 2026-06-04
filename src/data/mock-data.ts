import type { Category } from '@/db/schema';

export interface Activity {
  cat: string;
  ratio: number;
}

export interface DayEntry {
  slot: string;
  prod: number;
  note: string;
  acts: Activity[];
}

export const CAT_PALETTE = [
  '#5B8DEF','#C77DFF','#F2A65A','#3DD6C4','#F45B8B','#E8B84B','#7C9EFF','#52C77A','#FF8A65',
];

export function getCatMap(cats: Category[]): Record<string, Category> {
  return Object.fromEntries(cats.map((c) => [c.id, c]));
}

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
