import type { BabyEvent } from '../types';
import { DAY, startOfDay } from '../lib/time';
import { clipToDay, isFeed } from '../lib/events';

export default function DayStrip({ events, day, now }: { events: BabyEvent[]; day: number; now?: number }) {
  const pct = (t: number) => ((t - day) / DAY) * 100;
  const sleeps = events.filter((e) => e.type === 'sleep' && clipToDay(e, day));
  const dots = events.filter((e) => e.start >= day && e.start < day + DAY && (isFeed(e) || e.type === 'diaper' || e.type === 'med'));
  const isToday = startOfDay(Date.now()) === day;
  return (
    <div>
      <div className="relative h-9 overflow-hidden rounded-xl" style={{ background: 'var(--chip)' }}>
        {/* ночные зоны */}
        <div className="absolute inset-y-0 left-0" style={{ width: '25%', background: 'color-mix(in srgb, var(--sleep) 7%, transparent)' }} />
        <div className="absolute inset-y-0 right-0" style={{ width: '25%', background: 'color-mix(in srgb, var(--sleep) 7%, transparent)' }} />
        {sleeps.map((e) => {
          const c = clipToDay(e, day)!;
          return (
            <div
              key={e.id}
              className="absolute inset-y-1 rounded-lg"
              style={{ left: pct(c[0]) + '%', width: Math.max(0.8, pct(c[1]) - pct(c[0])) + '%', background: 'linear-gradient(135deg,#4f7cf0,#8b7cf5)' }}
            />
          );
        })}
        {dots.map((e) => (
          <div
            key={e.id}
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
            style={{
              left: pct(e.start) + '%',
              borderColor: 'var(--card)',
              background: isFeed(e) ? 'var(--feed)' : e.type === 'diaper' ? 'var(--diaper)' : 'var(--health)',
            }}
          />
        ))}
        {isToday && now && <div className="absolute inset-y-0 w-0.5" style={{ left: pct(now) + '%', background: 'var(--primary)' }} />}
      </div>
      <div className="mini mt-1 flex justify-between px-0.5">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
      <div className="mini mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <span>
          <i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: '#6f7ff2' }} />
          сон
        </span>
        <span>
          <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: 'var(--feed)' }} />
          кормление
        </span>
        <span>
          <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: 'var(--diaper)' }} />
          подгузник
        </span>
      </div>
    </div>
  );
}
