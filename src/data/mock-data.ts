import type { Category } from '@/db/schema';

export interface Activity {
  cat: string;
  ratio: number;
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

