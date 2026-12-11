import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { DAY, fmtDur, startOfDay } from '../lib/time';
import { summarize } from '../lib/events';
import { cn } from '../utils/cn';
import { Banner } from './ui';

interface Bar { label: string; values: number[]; colors: string[] }

function BarChart({ bars, unit, fmt }: { bars: Bar[]; unit?: string; fmt?: (v: number) => string }) {
  const totals = bars.map((b) => b.values.reduce((a, c) => a + c, 0));
  const max = Math.max(1, ...totals);
  return (
    <div>
      <div className="flex h-36 items-end gap-1.5">
        {bars.map((b, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div className="mini !text-[10px]">{totals[i] ? (fmt ? fmt(totals[i]) : totals[i]) : ''}</div>
            <div className="flex w-full flex-col-reverse overflow-hidden rounded-lg" style={{ height: `${(totals[i] / max) * 100}%`, minHeight: totals[i] ? 4 : 0 }}>
              {b.values.map((v, j) => <div key={j} style={{ height: `${totals[i] ? (v / totals[i]) * 100 : 0}%`, background: b.colors[j] }} />)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">{bars.map((b, i) => <div key={i} className="mini flex-1 text-center !text-[10px]">{b.label}</div>)}</div>
      {unit && <div className="mini mt-1 text-right">{unit}</div>}
    </div>
  );
}

export default function Stats() {
  const { events } = useApp();
  const [range, setRange] = useState(7);
  const today = startOfDay(Date.now());
  const days = useMemo(() => {
    const arr: { d: number; s: ReturnType<typeof summarize> }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = today - i * DAY;
      arr.push({ d, s: summarize(events, d) });
    }
    return arr;
  }, [events, range, today]);

  const label = (d: number) => (range <= 7 ? new Date(d).toLocaleDateString('ru-RU', { weekday: 'short' }) : String(new Date(d).getDate()));
  const n = Math.max(1, days.length);
  const avg = (f: (s: (typeof days)[0]['s']) => number) => days.reduce((a, x) => a + f(x.s), 0) / n;
  const from = today - (range - 1) * DAY;
  const withData = events.some((e) => e.start >= from && e.start < today + DAY);
  const previousFrom = from - range * DAY;
  const previousDays = Array.from({ length: range }, (_, i) => summarize(events, previousFrom + i * DAY));
  const previousHasData = events.some((e) => e.start >= previousFrom && e.start < from);
  const previousSleep = previousDays.reduce((sum, day) => sum + day.sleepMs, 0) / Math.max(1, range);
  const sleepDelta = avg((s) => s.sleepMs) - previousSleep;
  const feedTimes = events
    .filter((e) => (e.type === 'nursing' || e.type === 'bottle' || e.type === 'solids') && e.start >= from && e.start < today + DAY)
    .map((e) => e.start).sort((a, b) => a - b);
  const intervals = feedTimes.slice(1).map((t, i) => t - feedTimes[i]).filter((v) => v > 0);
  const sortedIntervals = intervals.slice().sort((a, b) => a - b);
  const typicalFeedGap = sortedIntervals.length
    ? sortedIntervals[Math.floor(sortedIntervals.length / 2)]
    : null;
  const sleepEvents = events.filter((e) => e.type === 'sleep' && e.end && e.start >= from && e.start < today + DAY).sort((a, b) => a.start - b.start);
  const wakeWindows = sleepEvents.slice(1).map((e, i) => e.start - (sleepEvents[i].end || sleepEvents[i].start)).filter((v) => v > 0 && v <= 18 * 3600000).sort((a, b) => a - b);
  const typicalWakeWindow = wakeWindows.length ? wakeWindows[Math.floor(wakeWindows.length / 2)] : null;
  const hours = Array(24).fill(0) as number[];
  events.forEach((e) => {
    if ((e.type === 'bottle' || e.type === 'nursing' || e.type === 'solids') && e.start >= from && e.start < today + DAY) hours[new Date(e.start).getHours()]++;
  });
  const maxH = Math.max(...hours);
  const fmtH = (ms: number) => (ms / 3600000).toFixed(1);

  return (
    <div>
      <div className="h1 mb-3">Статистика</div>
      <div className="seg mb-4">{[7, 14, 30].map((r) => <button key={r} className={cn(range === r && 'on')} onClick={() => setRange(r)}>{r} дней</button>)}</div>
      {!withData ? <div className="card empty">Данных пока нет. Добавьте записи, и здесь появятся графики 📊</div> : <>
        {typicalFeedGap !== null && <div className="card">
          <div className="title">Личный ритм</div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="stat"><div className="l">🍼 Типичный интервал между кормлениями</div><div className="v">{fmtDur(typicalFeedGap)}</div></div>
            <div className="stat"><div className="l">📅 Записей о кормлении</div><div className="v">{feedTimes.length}</div></div>
            {typicalWakeWindow !== null && <div className="stat col-span-2"><div className="l">🌤️ Типичное время бодрствования между снами</div><div className="v">{fmtDur(typicalWakeWindow)}</div></div>}
          </div>
          <div className="mini mt-2">Интервалы рассчитаны по медиане записей за выбранный период и отражают только внесённые данные. Это наблюдение за ритмом, а не рекомендация по режиму.</div>
        </div>}
        {previousHasData && <div className="card">
          <div className="title">Изменения относительно предыдущих {range} дней</div>
          <div className="stat">
            <div className="l">😴 Средняя продолжительность сна за сутки</div>
            <div className="v">{sleepDelta >= 0 ? '+' : '−'}{fmtDur(Math.abs(sleepDelta))}</div>
            <div className="mini">{sleepDelta >= 0 ? 'Больше' : 'Меньше'} сна в среднем за день по сравнению с предыдущим периодом.</div>
          </div>
        </div>}
        <div className="card">
          <div className="title">В среднем за день</div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="stat"><div className="l">🍼 Кормлений</div><div className="v">{avg((s) => s.feeds).toFixed(1)}</div></div>
            <div className="stat"><div className="l">😴 Сна</div><div className="v">{fmtDur(avg((s) => s.sleepMs))}</div></div>
            <div className="stat"><div className="l">🧷 Подгузников</div><div className="v">{avg((s) => s.diapers).toFixed(1)}</div></div>
            <div className="stat"><div className="l">🥛 Бутылочка</div><div className="v">{Math.round(avg((s) => s.bottleMl))} мл</div></div>
          </div>
        </div>
        <div className="card"><div className="title">Кормления в день</div><BarChart bars={days.map((x) => ({ label: label(x.d), values: [x.s.feeds], colors: ['var(--feed)'] }))} /></div>
        <div className="card">
          <div className="title">Сон, часов в сутки</div>
          <BarChart fmt={(v) => fmtH(v)} bars={days.map((x) => ({ label: label(x.d), values: [x.s.nightMs, x.s.napMs], colors: ['#4f5fe0', '#8fb0ff'] }))} />
          <div className="mini mt-2 flex gap-3"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: '#4f5fe0' }} />ночью</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: '#8fb0ff' }} />днём</span></div>
        </div>
        <div className="card">
          <div className="title">Подгузники</div>
          <BarChart bars={days.map((x) => ({ label: label(x.d), values: [x.s.wet, x.s.dirty], colors: ['var(--diaper)', '#a0662b'] }))} />
          <div className="mini mt-2 flex gap-3"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: 'var(--diaper)' }} />мокрые</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: '#a0662b' }} />грязные</span></div>
        </div>
        {events.some((e) => e.type === 'bottle') && <div className="card"><div className="title">Бутылочка, мл в день</div><BarChart bars={days.map((x) => ({ label: label(x.d), values: [x.s.bottleMl], colors: ['#ff9db8'] }))} /></div>}
        <div className="card">
          <div className="title">Когда чаще кормим</div>
          <div className="flex h-20 items-end gap-[3px]">{hours.map((h, i) => <div key={i} className="flex-1 rounded-t" style={{ height: `${maxH ? Math.max(4, (h / maxH) * 100) : 4}%`, background: h ? 'var(--feed)' : 'var(--chip)' }} title={`${i}:00 — ${h}`} />)}</div>
          <div className="mini mt-1 flex justify-between"><span>0</span><span>6</span><span>12</span><span>18</span><span>23 ч</span></div>
        </div>
        <Banner icon="ℹ️"><span className="text-[13px]">Статистика носит справочный характер. Если вас что-то беспокоит — обратитесь к педиатру.</span></Banner>
      </>}
    </div>
  );
}
