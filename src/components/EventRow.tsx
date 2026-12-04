import type { BabyEvent } from '../types';
import { EVENT_META, eventSub, eventTitle } from '../lib/events';
import { useApp } from '../lib/store';

export default function EventRow({ e, showDay }: { e: BabyEvent; showDay?: boolean }) {
  const { openSheet } = useApp();
  const m = EVENT_META[e.type];
  const dayText = showDay ? new Date(e.start).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ', ' : '';
  return (
    <button className="event" onClick={() => openSheet({ kind: 'event', id: e.id })}>
      <span className={`dot ${m.cat}`}>{m.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{eventTitle(e)}</span>
        <span className="mini block truncate">
          {dayText}
          {eventSub(e)}
        </span>
      </span>
      <span className="muted">›</span>
    </button>
  );
}
