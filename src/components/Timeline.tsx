import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { DAY, dayLabel, fmtDur, startOfDay } from '../lib/time';
import { EVENT_META, clipToDay, summarize } from '../lib/events';
import EventRow from './EventRow';
import DayStrip from './DayStrip';
import { cn } from '../utils/cn';

const FILTERS: [string, string][] = [
  ['all', 'Все'],
  ['feed', '🍼 Еда'],
  ['sleep', '😴 Сон'],
  ['diaper', '🧷 Подгузники'],
  ['pump', '🫗 Сцеживание'],
  ['health', '🌡️ Здоровье'],
  ['growth', '📏 Рост и заметки'],
];

export default function Timeline() {
  const { events, openSheet } = useApp();
  const [day, setDay] = useState(startOfDay(Date.now()));
  const [filter, setFilter] = useState('all');

  const dayEvents = useMemo(
    () =>
      events.filter((e) => {
        const inDay = e.start >= day && e.start < day + DAY;
        const overlap = e.type === 'sleep' && !inDay && clipToDay(e, day);
        return inDay || overlap;
      }),
    [events, day],
  );
  const filtered = dayEvents.filter((e) => filter === 'all' || EVENT_META[e.type].cat === filter);
  const s = summarize(events, day);
  const today = startOfDay(Date.now());

  return (
    <div>
      <div className="h1 mb-3">Лента</div>
      <div className="daypick">
        <button className="ghost" onClick={() => setDay(day - DAY)}>
          ‹
        </button>
        <div className="d">
          {dayLabel(day)}
          <div className="mini normal-case">{new Date(day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
        <button className="ghost" disabled={day >= today} onClick={() => setDay(Math.min(today, day + DAY))}>
          ›
        </button>
      </div>
      {day !== today && (
        <button className="chip mb-3" onClick={() => setDay(today)}>
          ⤒ К сегодняшнему дню
        </button>
      )}

      <div className="card">
        <DayStrip events={events} day={day} now={Date.now()} />
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          <div className="stat !p-2">
            <div className="l">🍼</div>
            <div className="v !text-[18px]">{s.feeds}</div>
          </div>
          <div className="stat !p-2">
            <div className="l">😴</div>
            <div className="v !text-[15px] !leading-[27px]">{fmtDur(s.sleepMs)}</div>
          </div>
          <div className="stat !p-2">
            <div className="l">🧷</div>
            <div className="v !text-[18px]">{s.diapers}</div>
          </div>
          <div className="stat !p-2">
            <div className="l">🥛</div>
            <div className="v !text-[15px] !leading-[27px]">{s.bottleMl || 0} мл</div>
          </div>
        </div>
      </div>

      <div className="chips mb-3">
        {FILTERS.map(([k, l]) => (
          <button key={k} className={cn('chip', filter === k && 'on')} onClick={() => setFilter(k)}>
            {l}
          </button>
        ))}
      </div>

      <div className="card">
        {filtered.length ? (
          filtered.map((e) => <EventRow key={e.id} e={e} />)
        ) : (
          <div className="empty">В этот день записей нет</div>
        )}
      </div>

      <button className="primary" onClick={() => openSheet({ kind: 'event' })}>
        + Добавить запись вручную
      </button>
    </div>
  );
}
