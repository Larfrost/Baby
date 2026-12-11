import type { BabyEvent, DiaperKind, EventType, MilkType } from '../types';
import { DAY, HOUR, fmtDur, fmtTime, startOfDay } from './time';

export const EVENT_META: Record<EventType, { label: string; icon: string; cat: 'feed' | 'sleep' | 'diaper' | 'pump' | 'health' | 'growth' }> = {
  nursing: { label: 'Грудь', icon: '🤱', cat: 'feed' },
  bottle: { label: 'Бутылочка', icon: '🍼', cat: 'feed' },
  solids: { label: 'Прикорм', icon: '🥣', cat: 'feed' },
  sleep: { label: 'Сон', icon: '😴', cat: 'sleep' },
  diaper: { label: 'Подгузник', icon: '🧷', cat: 'diaper' },
  pumping: { label: 'Сцеживание', icon: '🫗', cat: 'pump' },
  temp: { label: 'Температура', icon: '🌡️', cat: 'health' },
  med: { label: 'Лекарство', icon: '💊', cat: 'health' },
  growth: { label: 'Рост/вес', icon: '📏', cat: 'growth' },
  note: { label: 'Заметка', icon: '📝', cat: 'growth' },
};
export const DIAPER_LABEL: Record<DiaperKind, string> = { wet: 'Мокрый', dirty: 'Грязный', mixed: 'Смешанный', dry: 'Сухой' };
export const MILK_LABEL: Record<MilkType, string> = { breastmilk: 'Грудное', formula: 'Смесь', mixed: 'Смешанное' };

export const isFeed = (e?: BabyEvent) => !!e && (e.type === 'nursing' || e.type === 'bottle' || e.type === 'solids');

export function eventDuration(e: BabyEvent) {
  if (e.type === 'nursing') {
    if (e.segments && e.segments.length) return e.segments.reduce((s, x) => s + Math.max(0, (x.end || x.start) - x.start), 0);
    return Math.max(0, (e.end || 0) - (e.start || 0));
  }
  if (e.type === 'sleep' || e.type === 'pumping') return Math.max(0, (e.end || 0) - (e.start || 0));
  return 0;
}
export function nursingTotals(e: BabyEvent) {
  let L = 0;
  let R = 0;
  (e.segments || []).forEach((s) => {
    const d = Math.max(0, (s.end || s.start) - s.start);
    if (s.side === 'L') L += d;
    else R += d;
  });
  return { L, R, total: L + R };
}
export function isNightSleep(e: BabyEvent) {
  const h = new Date(e.start).getHours();
  return h >= 19 || h < 6;
}
export function eventTitle(e: BabyEvent) {
  switch (e.type) {
    case 'nursing': {
      const t = nursingTotals(e);
      const last = (e.segments || []).slice(-1)[0];
      return 'Грудь' + (last ? ' · ' + (last.side === 'L' ? 'левая' : 'правая') : '') + (t.total ? ' · ' + fmtDur(t.total) : '');
    }
    case 'bottle':
      return 'Бутылочка' + (e.amountMl ? ' · ' + e.amountMl + ' мл' : '') + (e.milkType && e.milkType !== 'formula' ? ' · ' + MILK_LABEL[e.milkType] : '');
    case 'solids':
      return 'Прикорм' + (e.food ? ' · ' + e.food : '') + (e.amount ? ' · ' + e.amount + ' г' : '') + (e.firstTime ? ' 🌟' : '') + (e.reaction && e.reaction !== 'none' ? ' ⚠️' : '');
    case 'sleep':
      return (isNightSleep(e) ? 'Ночной сон' : 'Сон') + (eventDuration(e) ? ' · ' + fmtDur(eventDuration(e)) : '');
    case 'diaper':
      return 'Подгузник · ' + (DIAPER_LABEL[e.kind || 'wet'] || e.kind);
    case 'pumping':
      return 'Сцеживание' + (e.side ? ' · ' + (e.side === 'both' ? 'обе' : e.side === 'L' ? 'левая' : 'правая') : '') + (e.amountMl ? ' · ' + e.amountMl + ' мл' : '');
    case 'temp':
      return 'Температура · ' + e.valueC + ' °C';
    case 'med':
      return 'Лекарство' + (e.name ? ' · ' + e.name : '') + (e.dose ? ' · ' + e.dose : '');
    case 'growth': {
      const p = [];
      if (e.weightKg) p.push(e.weightKg + ' кг');
      if (e.heightCm) p.push(e.heightCm + ' см');
      if (e.headCm) p.push('голова ' + e.headCm + ' см');
      return 'Измерения · ' + p.join(', ');
    }
    case 'note':
      return e.text || 'Заметка';
  }
}
export function eventSub(e: BabyEvent) {
  const dur = eventDuration(e);
  if ((e.type === 'sleep' || e.type === 'pumping' || e.type === 'nursing') && e.end) return `${fmtTime(e.start)} — ${fmtTime(e.end)}`;
  void dur;
  return fmtTime(e.start) + (e.note ? ' · ' + e.note : '');
}

/** Ограничить событие рамками дня и вернуть минуты */
export function clipToDay(e: BabyEvent, day: number): [number, number] | null {
  const s = Math.max(e.start, day);
  const en = Math.min(e.end || e.start, day + DAY);
  if (en <= s) return null;
  return [s, en];
}

export interface DaySummary {
  feeds: number;
  nursingMs: number;
  bottleMl: number;
  solids: number;
  sleepMs: number;
  napMs: number;
  nightMs: number;
  naps: number;
  diapers: number;
  wet: number;
  dirty: number;
  pumpMl: number;
}
export function summarize(events: BabyEvent[], day: number): DaySummary {
  const s: DaySummary = { feeds: 0, nursingMs: 0, bottleMl: 0, solids: 0, sleepMs: 0, napMs: 0, nightMs: 0, naps: 0, diapers: 0, wet: 0, dirty: 0, pumpMl: 0 };
  for (const e of events) {
    if (e.type === 'sleep') {
      const c = clipToDay(e, day);
      if (c) {
        const d = c[1] - c[0];
        s.sleepMs += d;
        if (isNightSleep(e)) s.nightMs += d;
        else {
          s.napMs += d;
          if (e.start >= day) s.naps++;
        }
      }
      continue;
    }
    if (e.type === 'nursing') {
      // Кормление считается в день начала, но длительность сегментов распределяется по календарным дням.
      if (e.start >= day && e.start < day + DAY) s.feeds++;
      const segments = e.segments?.length ? e.segments : [{ side: 'L' as const, start: e.start, end: e.end }];
      for (const segment of segments) {
        const from = Math.max(segment.start, day);
        const to = Math.min(segment.end || segment.start, day + DAY);
        if (to > from) s.nursingMs += to - from;
      }
      continue;
    }
    if (e.start < day || e.start >= day + DAY) continue;
    if (isFeed(e)) s.feeds++;
    if (e.type === 'bottle') s.bottleMl += Number(e.amountMl) || 0;
    if (e.type === 'solids') s.solids++;
    if (e.type === 'diaper') {
      s.diapers++;
      if (e.kind === 'wet' || e.kind === 'mixed') s.wet++;
      if (e.kind === 'dirty' || e.kind === 'mixed') s.dirty++;
    }
    if (e.type === 'pumping') s.pumpMl += Number(e.amountMl) || 0;
  }
  return s;
}

export function lastOf(events: BabyEvent[], pred: (e: BabyEvent) => boolean) {
  return events.find(pred);
}

export function dayKey(ts: number) {
  return startOfDay(ts);
}
export { HOUR };
