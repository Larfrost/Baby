export const MIN = 60000;
export const HOUR = 3600000;
export const DAY = 86400000;

export const pad = (n: number) => String(n).padStart(2, '0');
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
export function fmtTime(ts: number) {
  const d = new Date(ts);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}
export function toLocalInput(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fromLocalInput(v: string) {
  const t = new Date(v).getTime();
  return isNaN(t) ? null : t;
}
export function fmtDur(ms: number) {
  const total = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return m + ' мин';
  if (!m) return h + ' ч';
  return h + ' ч ' + m + ' мин';
}
export function fmtDurShort(ms: number) {
  ms = Math.max(0, ms);
  const h = Math.floor(ms / HOUR);
  const m = Math.floor((ms % HOUR) / MIN);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return d + ' д ' + (rh ? rh + ' ч' : '');
  }
  if (h) return h + ' ч ' + (m ? m + ' м' : '');
  return Math.max(1, m) + ' мин';
}
export function fmtHMS(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return (h ? h + ':' + pad(m) : m) + ':' + pad(ss);
}
export function dayLabel(ts: number) {
  const t = startOfDay(Date.now());
  const d = startOfDay(ts);
  if (d === t) return 'Сегодня';
  if (d === t - DAY) return 'Вчера';
  if (d === t + DAY) return 'Завтра';
  return new Date(ts).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
}
export function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function fmtDateShort(ts: number) {
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export interface AgeInfo {
  text: string;
  months: number; // whole months
  monthsFloat: number;
  days: number;
  known: boolean;
}
export function ageInfo(birth: string): AgeInfo {
  if (!birth) return { text: 'Укажите дату рождения', months: 0, monthsFloat: 0, days: 0, known: false };
  const b = new Date(birth + 'T00:00:00');
  const bt = b.getTime();
  const now = new Date();
  const days = Math.floor((startOfDay(now.getTime()) - startOfDay(bt)) / DAY);
  if (days < 0) return { text: '', months: 0, monthsFloat: 0, days: 0, known: false };
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (now.getDate() < b.getDate()) months--;
  months = Math.max(0, months);
  let text: string;
  if (days < 14) text = days + ' ' + plural(days, 'день', 'дня', 'дней');
  else if (months < 2) text = Math.floor(days / 7) + ' нед.';
  else if (months < 24) {
    const w = Math.floor((days - months * 30.44) / 7);
    text = months + ' мес.' + (w > 0 ? ' ' + w + ' нед.' : '');
  } else {
    const y = Math.floor(months / 12);
    const m = months % 12;
    text = y + ' ' + plural(y, 'год', 'года', 'лет') + (m ? ' ' + m + ' мес.' : '');
  }
  return { text, months, monthsFloat: days / 30.4375, days, known: true };
}

// Wake windows by age (months) [min,max] minutes — rough guidance
const WAKE_WINDOWS: [number, [number, number]][] = [
  [0, [35, 60]],
  [1, [50, 90]],
  [2, [60, 120]],
  [3, [75, 120]],
  [4, [90, 150]],
  [5, [120, 180]],
  [6, [120, 210]],
  [7, [150, 210]],
  [8, [150, 240]],
  [9, [180, 240]],
  [10, [180, 270]],
  [11, [180, 270]],
  [12, [210, 300]],
  [15, [240, 330]],
  [18, [300, 360]],
  [24, [330, 420]],
];
export function wakeWindowForAge(months: number): [number, number] {
  let w = WAKE_WINDOWS[0][1];
  for (const [m, ww] of WAKE_WINDOWS) if (months >= m) w = ww;
  return w;
}

export function vibrate(p: number | number[]) {
  try {
    navigator.vibrate && navigator.vibrate(p);
  } catch {
    /* ignore */
  }
}
