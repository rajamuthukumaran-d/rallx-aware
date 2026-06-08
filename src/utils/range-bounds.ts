function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function getRangeBounds(range: 'today' | 'week' | 'month', weekStart: 'Monday' | 'Sunday' = 'Monday'): [string, string, string, string] {
  const now = new Date();

  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const prevStart = new Date(start);
    prevStart.setDate(start.getDate() - 1);
    return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(start)];
  }

  if (range === 'week') {
    const day = now.getDay();
    let diffToStart = 0;
    if (weekStart === 'Monday') {
      diffToStart = day === 0 ? -6 : 1 - day;
    } else {
      diffToStart = -day;
    }
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() + diffToStart);
    startOfWeek.setHours(0, 0, 0, 0);
    const nextStart = new Date(startOfWeek);
    nextStart.setDate(startOfWeek.getDate() + 7);
    const prevStart = new Date(startOfWeek);
    prevStart.setDate(startOfWeek.getDate() - 7);
    return [toLocalISO(startOfWeek), toLocalISO(nextStart), toLocalISO(prevStart), toLocalISO(startOfWeek)];
  }

  // month
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevEnd = new Date(start);
  return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(prevEnd)];
}
