import type { WeekStart } from '@/features/settings/WeekStartSheet';

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function weekStartOffset(year: number, month0: number, weekStart: WeekStart): number {
  const day = new Date(year, month0, 1).getDay();
  return weekStart === 'Monday' ? (day + 6) % 7 : day;
}
