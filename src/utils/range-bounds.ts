function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function getRangeBounds(range: 'today' | 'week' | 'month'): [string, string, string, string] {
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
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);
    const nextMonday = new Date(monday);
    nextMonday.setDate(monday.getDate() + 7);
    const prevMonday = new Date(monday);
    prevMonday.setDate(monday.getDate() - 7);
    return [toLocalISO(monday), toLocalISO(nextMonday), toLocalISO(prevMonday), toLocalISO(monday)];
  }

  // month
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevEnd = new Date(start);
  return [toLocalISO(start), toLocalISO(end), toLocalISO(prevStart), toLocalISO(prevEnd)];
}
