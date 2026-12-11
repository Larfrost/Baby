import { useMemo, useState } from 'react';
import { useApp, useNow } from '../lib/store';
import {
  HOUR,
  MIN,
  ageInfo,
  fmtDur,
  fmtDurShort,
  fmtHMS,
  fmtTime,
  startOfDay,
  wakeWindowForAge,
} from '../lib/time';
import { eventTitle, isFeed, summarize } from '../lib/events';
import { bandForAge } from '../data/content';
import { normForMonths } from '../data/sleep';
import { Ring } from './ui';
import DayStrip from './DayStrip';
import EventRow from './EventRow';
import { useSound } from '../lib/sounds';

function Header() {
  const { profile, state, switchProfile, openSheet } = useApp();
  const age = ageInfo(profile.birth);
  return (
    <div className="mb-3 flex items-center gap-3">
      <button
        className="avatar"
        style={{ background: `color-mix(in srgb, ${profile.color} 25%, var(--card))` }}
        onClick={() => openSheet({ kind: 'profile', id: profile.id })}
        aria-label="Профиль"
      >
        {profile.gender === 'girl' ? '👧' : profile.gender === 'boy' ? '👦' : '👶'}
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={() => openSheet({ kind: 'profile', id: profile.id })}>
        <div className="h1 truncate">{profile.name}</div>
        <div className="mini">{age.text}</div>
      </button>
      {state.profiles.length > 1 && (
        <div className="flex gap-1">
          {state.profiles.map((p) => (
            <button
              key={p.id}
              onClick={() => switchProfile(p.id)}
              className="grid h-9 w-9 place-items-center rounded-xl text-sm font-extrabold text-white"
              style={{ background: p.color, opacity: p.id === profile.id ? 1 : 0.4 }}
            >
              {p.name.slice(0, 1).toUpperCase()}
            </button>
          ))}
        </div>
      )}
      <button className="ghost" onClick={() => openSheet({ kind: 'sounds' })} aria-label="Звуки для сна">
        🎧
      </button>
    </div>
  );
}

function NursingTimerCard() {
  const { active, switchNursing, togglePauseNursing, finishNursing, cancelNursing } = useApp();
  const now = useNow();
  const n = active.nursing;
  if (!n) return null;
  let total = 0;
  n.segments.forEach((s) => {
    if (s.end) total += s.end - s.start;
    else if (!n.pausedAt) total += now - s.start;
  });
  const cur = n.segments[n.segments.length - 1];
  const curMs = !n.pausedAt && cur && !cur.end ? now - cur.start : 0;
  const L = n.segments.filter((s) => s.side === 'L').reduce((a, s) => a + ((s.end || (n.pausedAt ? s.start : now)) - s.start), 0);
  const R = n.segments.filter((s) => s.side === 'R').reduce((a, s) => a + ((s.end || (n.pausedAt ? s.start : now)) - s.start), 0);
  return (
    <div className="timer-card feed">
      <div className="relative z-[1] flex items-start justify-between">
        <div>
          <div className="sub">
            🤱 Кормление грудью · {cur.side === 'L' ? 'левая' : 'правая'} {n.pausedAt ? '· пауза' : ''}
          </div>
          <div className={`big mt-1 ${n.pausedAt ? '' : 'pulse'}`}>{fmtHMS(total)}</div>
          <div className="sub mt-1">
            Текущая грудь: {fmtHMS(curMs)} · Л {Math.round(L / MIN)} м / П {Math.round(R / MIN)} м
          </div>
        </div>
      </div>
      <div className="relative z-[1] mt-3 grid grid-cols-3 gap-2">
        <button className="pill" onClick={switchNursing}>
          ⇄ Другая грудь
        </button>
        <button className="pill" onClick={togglePauseNursing}>
          {n.pausedAt ? '▶ Продолжить' : '⏸ Пауза'}
        </button>
        <button className="pill" style={{ background: '#fff', color: '#e0446f' }} onClick={finishNursing}>
          ✓ Готово
        </button>
      </div>
      <button className="relative z-[1] mt-2 text-xs font-bold opacity-80" onClick={() => confirm('Отменить кормление без сохранения?') && cancelNursing()}>
        Отменить
      </button>
    </div>
  );
}

function SleepTimerCard() {
  const { active, finishSleep, cancelSleep, profile, events } = useApp();
  const now = useNow(15000);
  const s = active.sleep;
  if (!s) return null;
  const age = ageInfo(profile.birth);
  const night = new Date(s.start).getHours() >= 19 || new Date(s.start).getHours() < 6;
  const previous = events
    .filter((e) => e.type === 'sleep' && e.end && e.end <= now && e.end > e.start)
    .sort((a, b) => (b.end || 0) - (a.end || 0));
  const similar = previous
    .filter((e) => {
      const h = new Date(e.start).getHours();
      const wasNight = h >= 19 || h < 6;
      const duration = (e.end || 0) - e.start;
      return wasNight === night && duration >= (night ? 3 : 15) * MIN && duration <= (night ? 16 : 240) * MIN;
    })
    .slice(0, 8)
    .map((e) => (e.end || 0) - e.start)
    .sort((a, b) => a - b);
  const napIndex = previous.filter((e) => e.start >= startOfDay(now) && new Date(e.start).getHours() >= 6 && new Date(e.start).getHours() < 19).length;
  const expectedDuration = similar.length
    ? similar[Math.floor(similar.length / 2)]
    : night
      ? 10 * HOUR
      : (normForMonths(age.monthsFloat).naps[Math.min(napIndex, normForMonths(age.monthsFloat).naps.length - 1)] || 60) * MIN;
  const expectedWake = s.start + expectedDuration;
  const remaining = expectedWake - now;
  return (
    <div className="timer-card sleep">
      <div className="sub relative z-[1]">😴 Малыш спит с {fmtTime(s.start)}</div>
      <div className="big pulse relative z-[1] mt-1">{fmtHMS(now - s.start)}</div>
      <div className="relative z-[1] mt-3 rounded-xl px-3 py-2.5" style={{ background: 'rgba(255,255,255,.18)' }}>
        <div className="text-[11px] font-bold uppercase tracking-wide opacity-85">🌤 Ориентировочное пробуждение</div>
        <div className="mt-0.5 text-[25px] font-extrabold leading-tight">{fmtTime(expectedWake)}</div>
        <div className="mt-0.5 text-[12px] font-semibold">
          {remaining > 0 ? `Примерно через ${fmtDurShort(remaining)}` : 'Ожидаемое время уже прошло — малыш может проснуться в любой момент'}
        </div>
        <div className="mt-1 text-[10px] opacity-80">Прогноз по возрастным нормам и прошлым снам. Это ориентир, не время для обязательного пробуждения.</div>
      </div>
      <div className="sub relative z-[1] mt-2">{age.known ? 'Тихо, не будите 🤫' : 'Шшш...'}</div>
      <div className="relative z-[1] mt-3 grid grid-cols-2 gap-2">
        <button className="pill" style={{ background: '#fff', color: '#4f5fe0' }} onClick={finishSleep}>
          ☀️ Проснулся
        </button>
        <button className="pill" onClick={() => confirm('Отменить сон без сохранения?') && cancelSleep()}>
          Отменить
        </button>
      </div>
    </div>
  );
}

function PumpTimerCard() {
  const { active, cancelPumping, openSheet } = useApp();
  const now = useNow();
  const p = active.pumping;
  if (!p) return null;
  return (
    <div className="timer-card pump">
      <div className="sub relative z-[1]">🫗 Сцеживание · {p.side === 'both' ? 'обе' : p.side === 'L' ? 'левая' : 'правая'}</div>
      <div className="big pulse relative z-[1] mt-1">{fmtHMS(now - p.start)}</div>
      <div className="relative z-[1] mt-3 grid grid-cols-2 gap-2">
        <button className="pill" style={{ background: '#fff', color: '#0f8f84' }} onClick={() => openSheet({ kind: 'pumpFinish' })}>
          ✓ Завершить
        </button>
        <button className="pill" onClick={() => confirm('Отменить сцеживание?') && cancelPumping()}>
          Отменить
        </button>
      </div>
    </div>
  );
}

/** Прогноз следующего сна и пробуждения с обновлением в реальном времени. */
function SleepPrediction() {
  const { events, active, profile, startSleep } = useApp();
  const now = useNow(15000);
  const age = ageInfo(profile.birth);
  const [wMin, wMax] = wakeWindowForAge(age.monthsFloat);
  const completedSleeps = useMemo(
    () => events
      .filter((e) => e.type === 'sleep' && e.end && e.end <= now && e.end > e.start)
      .sort((a, b) => (b.end || 0) - (a.end || 0)),
    [events, now],
  );
  const lastSleep = completedSleeps[0];
  const todayNaps = completedSleeps.filter((e) => e.start >= startOfDay(now) && new Date(e.start).getHours() >= 6 && new Date(e.start).getHours() < 19).length;
  const isNight = active.sleep ? (new Date(active.sleep.start).getHours() >= 19 || new Date(active.sleep.start).getHours() < 6) : false;

  // Берём медиану последних похожих снов, чтобы прогноз постепенно подстраивался под малыша.
  const typicalDuration = (night: boolean) => {
    const samples = completedSleeps
      .filter((e) => {
        const h = new Date(e.start).getHours();
        const eventIsNight = h >= 19 || h < 6;
        const duration = (e.end || 0) - e.start;
        return eventIsNight === night && duration >= (night ? 3 : 15) * MIN && duration <= (night ? 16 : 240) * MIN;
      })
      .slice(0, 8)
      .map((e) => (e.end || 0) - e.start)
      .sort((a, b) => a - b);
    if (samples.length) return samples[Math.floor(samples.length / 2)];
    if (night) return 10 * HOUR;
    const norms = normForMonths(age.monthsFloat).naps;
    return (norms[Math.min(todayNaps, norms.length - 1)] || 60) * MIN;
  };

  if (active.sleep) {
    const expectedDuration = typicalDuration(isNight);
    const expectedWake = active.sleep.start + expectedDuration;
    const remaining = expectedWake - now;
    const progress = (now - active.sleep.start) / expectedDuration;
    return (
      <div className="card relative overflow-hidden text-white" style={{ background: 'linear-gradient(135deg,#5146a8,#8b7cf5)' }}>
        <div className="relative z-[1] flex items-center gap-4">
          <Ring progress={progress} color="#fff">
            <div className="text-[11px] font-bold opacity-80">спит уже</div>
            <div className="text-[19px] font-extrabold leading-tight">{fmtDurShort(now - active.sleep.start)}</div>
          </Ring>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">😴 Малыш спит</div>
            <div className="text-[18px] font-extrabold leading-tight">Пробуждение около {fmtTime(expectedWake)}</div>
            <div className="mt-1 text-[12px] font-semibold opacity-90">
              {remaining > 0 ? `Ориентировочно через ${fmtDurShort(remaining)}` : 'Ожидаемое время уже прошло — ориентируйтесь на малыша'}
            </div>
            <div className="mt-1 text-[11px] opacity-80">Расчёт по возрасту и прошлым снам. Не нужно будить по таймеру.</div>
          </div>
        </div>
      </div>
    );
  }

  if (!lastSleep?.end) {
    return (
      <div className="card flex items-center gap-3">
        <span className="text-3xl">🌙</span>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">Прогноз сна</div>
          <div className="hint">Запишите, когда малыш проснулся или завершился первый сон — тогда рассчитаем время следующего укладывания.</div>
        </div>
        <button className="ghost" onClick={startSleep}>Уснул</button>
      </div>
    );
  }

  const awake = Math.max(0, now - lastSleep.end);
  const startAt = lastSleep.end + wMin * MIN;
  const endAt = lastSleep.end + wMax * MIN;
  const progress = awake / (wMax * MIN);
  const inWindow = now >= startAt && now <= endAt;
  const overdue = now > endAt;
  const bg = overdue
    ? 'linear-gradient(135deg,#e5484d,#ff7a59)'
    : inWindow
      ? 'linear-gradient(135deg,#f59e0b,#ff9b55)'
      : 'linear-gradient(135deg,#477bd8,#8878ed)';
  return (
    <div className="card relative overflow-hidden text-white" style={{ background: bg }}>
      <div className="relative z-[1] flex items-center gap-4">
        <Ring progress={progress} color="#fff">
          <div className="text-[11px] font-bold opacity-80">бодрствует</div>
          <div className="text-[19px] font-extrabold leading-tight">{fmtDurShort(awake)}</div>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">Следующий сон</div>
          <div className="text-[18px] font-extrabold leading-tight">
            {overdue ? 'Пора укладывать' : inWindow ? 'Подходящее время для сна' : `Укладывать в ${fmtTime(startAt)}–${fmtTime(endAt)}`}
          </div>
          <div className="mt-1 text-[12px] font-semibold opacity-90">
            {overdue ? `Окно закончилось в ${fmtTime(endAt)} · лучше начать укладывание сейчас` : inWindow ? `Окно сна до ${fmtTime(endAt)}` : `До начала окна примерно ${fmtDurShort(startAt - now)}`}
          </div>
          <div className="mt-1 text-[11px] opacity-80">
            {age.known ? `Возраст: ${age.text} · окно бодрствования ${fmtDur(wMin * MIN)}–${fmtDur(wMax * MIN)}` : 'Укажите дату рождения для возрастного прогноза'}
          </div>
          <button className="pill mt-2" style={{ background: '#fff', color: '#4f5fe0' }} onClick={startSleep}>😴 Малыш уснул</button>
        </div>
      </div>
    </div>
  );
}
function Status() {
  const { events, state, active } = useApp();
  const now = useNow(15000);
  const lastFeed = events.find(isFeed);
  const lastDiaper = events.find((e) => e.type === 'diaper');
  const lastSleep = events.find((e) => e.type === 'sleep' && e.end);
  const nextFeed = lastFeed ? lastFeed.start + state.settings.feedInterval * HOUR : null;
  return (
    <div className="card">
      <div className="title">Сейчас</div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="stat">
          <div className="l">🍼 Кормили</div>
          <div className="v">{lastFeed ? fmtDurShort(now - lastFeed.start) : '—'}</div>
          <div className="s">
            {lastFeed ? 'назад' : 'нет записей'}
          </div>
        </div>
        <div className="stat">
          <div className="l">😴 Проснулся</div>
          <div className="v">{active.sleep ? 'спит' : lastSleep?.end ? fmtDurShort(now - lastSleep.end) : '—'}</div>
          <div className="s">{active.sleep ? 'идёт сон' : lastSleep ? 'назад' : 'нет записей'}</div>
        </div>
        <div className="stat">
          <div className="l">🧷 Подгузник</div>
          <div className="v">{lastDiaper ? fmtDurShort(now - lastDiaper.start) : '—'}</div>
          <div className="s">{lastDiaper ? 'назад' : 'нет записей'}</div>
        </div>
      </div>
      {nextFeed && !active.nursing && (
        <div className="hint mt-3">
          {nextFeed > now ? (
            <>
              🔔 Следующее кормление примерно через <b>{fmtDurShort(nextFeed - now)}</b> ({fmtTime(nextFeed)})
            </>
          ) : (
            <b style={{ color: 'var(--danger)' }}>⏰ Пора кормить — прошло больше {state.settings.feedInterval} ч</b>
          )}
        </div>
      )}
    </div>
  );
}

function QuickActions() {
  const { openSheet, startSleep, active, startNursing, state, quickDiaper } = useApp();
  return (
    <div className="card">
      <div className="title">Быстрая запись</div>
      <div className="grid grid-cols-4 gap-2.5">
        <button className="btn btn-feed" onClick={() => (active.nursing ? undefined : openSheet({ kind: 'feed' }))}>
          <span className="ic">🍼</span>
          <span className="sm">Кормление</span>
        </button>
        <button className="btn btn-sleep" onClick={() => (active.sleep ? undefined : startSleep())}>
          <span className="ic">😴</span>
          <span className="sm">Сон</span>
        </button>
        <button className="btn btn-diaper" onClick={() => openSheet({ kind: 'diaper' })}>
          <span className="ic">🧷</span>
          <span className="sm">Подгузник</span>
        </button>
        <button className="btn btn-pump" onClick={() => openSheet({ kind: 'pump' })}>
          <span className="ic">🫗</span>
          <span className="sm">Сцеж.</span>
        </button>
        <button className="btn btn-health" onClick={() => openSheet({ kind: 'event', type: 'temp' })}>
          <span className="ic">🌡️</span>
          <span className="sm">Темп.</span>
        </button>
        <button className="btn btn-health" onClick={() => openSheet({ kind: 'event', type: 'med' })}>
          <span className="ic">💊</span>
          <span className="sm">Лекарство</span>
        </button>
        <button className="btn btn-grow" onClick={() => openSheet({ kind: 'event', type: 'growth' })}>
          <span className="ic">📏</span>
          <span className="sm">Рост/вес</span>
        </button>
        <button className="btn btn-grow" onClick={() => openSheet({ kind: 'event', type: 'note' })}>
          <span className="ic">📝</span>
          <span className="sm">Заметка</span>
        </button>
      </div>
      {!active.nursing && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button className="ghost" onClick={() => startNursing(state.last.breastSide === 'L' ? 'R' : 'L')}>
            🤱 Грудь: начать с {state.last.breastSide === 'L' ? 'правой' : 'левой'}
          </button>
          <button className="ghost" onClick={() => quickDiaper(state.last.diaper)}>
            ⚡ Повторить подгузник
          </button>
        </div>
      )}
    </div>
  );
}

function Today() {
  const { events } = useApp();
  const now = useNow(30000);
  const day = startOfDay(now);
  const s = useMemo(() => summarize(events, day), [events, day]);
  const yesterday = useMemo(() => summarize(events, day - 86400000), [events, day]);
  const cmp = (a: number, b: number) => (b ? (a >= b ? '▲ ' : '▼ ') + Math.abs(a - b) : '');
  return (
    <div className="card">
      <div className="title">Сегодня</div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="stat">
          <div className="l">🍼 Кормления</div>
          <div className="v">{s.feeds}</div>
          <div className="s">
            {s.bottleMl ? s.bottleMl + ' мл · ' : ''}
            {s.nursingMs ? 'грудь ' + fmtDur(s.nursingMs) : s.bottleMl ? '' : 'пока нет'}
            {yesterday.feeds ? ' · вчера ' + yesterday.feeds : ''}
          </div>
        </div>
        <div className="stat">
          <div className="l">😴 Сон</div>
          <div className="v">{fmtDur(s.sleepMs)}</div>
          <div className="s">
            дн. {fmtDur(s.napMs)} · ноч. {fmtDur(s.nightMs)}
          </div>
        </div>
        <div className="stat">
          <div className="l">🧷 Подгузники</div>
          <div className="v">{s.diapers}</div>
          <div className="s">
            💧 {s.wet} · 💩 {s.dirty} {s.diapers ? cmp(s.diapers, yesterday.diapers) && '· ' + cmp(s.diapers, yesterday.diapers) : ''}
          </div>
        </div>
        <div className="stat">
          <div className="l">🫗 Сцежено</div>
          <div className="v">{s.pumpMl ? s.pumpMl + ' мл' : '—'}</div>
          <div className="s">{s.solids ? 'Прикорм: ' + s.solids : 'Прикорма пока нет'}</div>
        </div>
      </div>
      <div className="mt-4">
        <DayStrip events={events} day={day} now={now} />
      </div>
    </div>
  );
}

const DEFAULT_CARE_ACTIVITIES = ['Прогулка', 'Купание', 'Выкладывание на живот', 'Массаж', 'Витамин D', 'Гигиена'];
const CARE_ICONS: Record<string, string> = { Прогулка: '🚶', Купание: '🛁', 'Выкладывание на живот': '🤸', Массаж: '💆', 'Витамин D': '☀️', Гигиена: '🧼' };

function CareRoutines() {
  const { events, addEvent, openSheet, showToast, state, setSettings } = useApp();
  const [draft, setDraft] = useState('');
  const now = useNow(30000);
  const day = startOfDay(now);
  const activities = state.settings.careActivities || DEFAULT_CARE_ACTIVITIES;
  const done = events.filter((e) => e.type === 'note' && e.text?.startsWith('Уход · ') && e.start >= day && e.start < day + 86400000);
  const completed = new Set(done.map((e) => e.text?.slice('Уход · '.length)));
  const log = (label: string) => {
    addEvent({ type: 'note', start: Date.now(), text: 'Уход · ' + label });
    showToast('Записано: ' + label);
  };
  const addActivity = () => {
    const label = draft.trim();
    if (!label) return;
    if (activities.some((x) => x.toLocaleLowerCase() === label.toLocaleLowerCase())) {
      showToast('Такая процедура уже есть');
      return;
    }
    setSettings({ careActivities: [...activities, label] });
    setDraft('');
    showToast('Процедура добавлена');
  };
  const removeActivity = (label: string) => {
    if (DEFAULT_CARE_ACTIVITIES.includes(label)) return;
    setSettings({ careActivities: activities.filter((x) => x !== label) });
  };
  return (
    <div className="card">
      <div className="flex items-center justify-between gap-2">
        <div className="title !mb-0">Ежедневный уход</div>
        <span className="chip on !py-1">{completed.size}/{activities.length}</span>
      </div>
      <div className="mini mt-1">Настройте свои процедуры и отмечайте выполненное — записи сохраняются в общей ленте.</div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {activities.map((label) => {
          const isDone = completed.has(label);
          return (
            <div key={label} className="min-w-0 rounded-xl" style={{ background: isDone ? 'color-mix(in srgb, var(--ok) 10%, var(--card))' : 'var(--soft)' }}>
              <button className="flex min-h-11 w-full items-center gap-2 px-2.5 py-2 text-left" onClick={() => log(label)}>
                <span className="text-xl">{CARE_ICONS[label] || '⭐'}</span>
                <span className="min-w-0 flex-1 text-[13px] font-bold">{label}</span>
                <span className="mini">{isDone ? '✓' : '+'}</span>
              </button>
              {!DEFAULT_CARE_ACTIVITIES.includes(label) && <button className="px-2.5 pb-2 text-[11px] font-bold" style={{ color: 'var(--danger)' }} onClick={() => removeActivity(label)}>Удалить свою процедуру</button>}
            </div>
          );
        })}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); addActivity(); }}>
        <input className="min-w-0 flex-1" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Своя процедура, например «Прогулка с коляской»" maxLength={32} />
        <button className="primary !w-auto !px-4" type="submit" disabled={!draft.trim()}>Добавить</button>
      </form>
      <button className="ghost mt-2 w-full" onClick={() => openSheet({ kind: 'event', type: 'note' })}>＋ Другая заметка</button>
      {done.length > 0 && <div className="mini mt-2">Сегодня записей ухода: {done.length}. Повторные отметки тоже сохраняются.</div>}
    </div>
  );
}

function DailyTip() {
  const { profile, setTab } = useApp();
  const age = ageInfo(profile.birth);
  const band = bandForAge(age.monthsFloat);
  const dayIdx = Math.floor(Date.now() / 86400000);
  const tip = band.tips[dayIdx % band.tips.length];
  const play = band.play[dayIdx % band.play.length];
  return (
    <div className="card">
      <div className="title">Идея дня · {band.title}</div>
      <div className="flex items-start gap-3">
        <span className="dot growth text-[26px]">{play.icon}</span>
        <div className="flex-1">
          <div className="font-extrabold">{play.title}</div>
          <div className="hint">{play.text}</div>
        </div>
      </div>
      <div className="banner info mb-0 mt-3">
        <span>💡</span>
        <div className="flex-1 text-[13px]">{tip}</div>
      </div>
      <button className="ghost mt-3 w-full" onClick={() => setTab('grow')}>
        Развитие, вехи и прививки →
      </button>
    </div>
  );
}

function SoundBanner() {
  const { openSheet } = useApp();
  const snd = useSound();
  if (snd.playing) return null;
  return (
    <button
      className="card mb-3.5 flex w-full items-center gap-3 text-left"
      style={{ background: 'color-mix(in srgb, var(--sleep) 12%, var(--card))' }}
      onClick={() => openSheet({ kind: 'sounds' })}
    >
      <span className="text-3xl">🎧</span>
      <span className="flex-1">
        <span className="block font-extrabold">Звуки для сна</span>
        <span className="hint block">Белый шум, океан, сердцебиение, колыбельная — с таймером выключения</span>
      </span>
      <span className="muted">›</span>
    </button>
  );
}

export default function Home() {
  const { events, profile, openSheet } = useApp();
  const recent = events.slice(0, 5);
  const noBirth = !profile.birth;
  return (
    <div>
      <Header />
      {noBirth && (
        <button className="banner info w-full text-left" onClick={() => openSheet({ kind: 'profile', id: profile.id })}>
          <span>🎂</span>
          <span className="flex-1">Укажите дату рождения — мы подстроим прогноз сна, советы, вехи и прививки под возраст.</span>
        </button>
      )}
      <NursingTimerCard />
      <SleepTimerCard />
      <PumpTimerCard />
      <SleepPrediction />
      <QuickActions />
      <Status />
      <Today />
      <CareRoutines />
      <SoundBanner />
      <DailyTip />
      <div className="card">
        <div className="title">Последние записи</div>
        {recent.length ? recent.map((e) => <EventRow key={e.id} e={e} showDay />) : <div className="empty">Пока пусто. Нажмите «Кормление» или «Сон», чтобы начать 👆</div>}
        {events[0] && (
          <div className="hint mt-2">Последнее: {eventTitle(events[0])}</div>
        )}
      </div>
    </div>
  );
}
