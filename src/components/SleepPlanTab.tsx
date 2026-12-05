import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { MIN, ageInfo, fmtDur, fmtTime, pad } from '../lib/time';
import { buildPlan, type PlanKind } from '../data/sleep';
import { cn } from '../utils/cn';

const WAKE_KEY = 'baby.sleepPlan.wake';
const MAX_MONTHS = 24;

const COLORS: Record<PlanKind, string> = {
  wake: 'var(--diaper)',
  nap: 'var(--sleep)',
  night: '#5b4fc4',
};
const ICONS: Record<PlanKind, string> = { wake: '☀️', nap: '😴', night: '🌙' };

function loadWake() {
  try {
    const v = localStorage.getItem(WAKE_KEY);
    if (v && /^\d{2}:\d{2}$/.test(v)) return v;
  } catch {
    /* ignore */
  }
  return '07:00';
}

function tzLabel() {
  let name = '';
  try {
    name = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    /* ignore */
  }
  const off = -new Date().getTimezoneOffset();
  const sign = off >= 0 ? '+' : '−';
  const a = Math.abs(off);
  const utc = `UTC${sign}${Math.floor(a / 60)}${a % 60 ? ':' + pad(a % 60) : ''}`;
  return name ? `${name.replace(/_/g, ' ')} · ${utc}` : utc;
}

function monthLabel(m: number) {
  if (m === 0) return '0–1 мес. (новорождённый)';
  if (m === MAX_MONTHS) return '24+ мес. (2 года и старше)';
  return `${m} мес.`;
}

export default function SleepPlanTab() {
  const { profile, events, openSheet } = useApp();
  const age = ageInfo(profile.birth);
  const defaultMonths = age.known ? Math.min(MAX_MONTHS, age.months) : 3;

  const [months, setMonths] = useState(defaultMonths);
  const [customAge, setCustomAge] = useState(false);
  const [wake, setWake] = useState(loadWake);
  const [now, setNow] = useState(Date.now());

  // Если профиль/дата рождения сменились — подстраиваем возраст, пока пользователь не выбрал вручную
  useEffect(() => {
    if (!customAge) setMonths(defaultMonths);
  }, [defaultMonths, customAge]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(WAKE_KEY, wake);
    } catch {
      /* ignore */
    }
  }, [wake]);

  const plan = useMemo(() => buildPlan(months), [months]);

  // Якорь плана: ближайший прошедший подъём (до подъёма — это ещё ночь предыдущего дня)
  const anchor = useMemo(() => {
    const [h, m] = wake.split(':').map(Number);
    const d = new Date(now);
    d.setHours(h || 0, m || 0, 0, 0);
    let ts = d.getTime();
    if (ts > now) {
      const y = new Date(ts);
      y.setDate(y.getDate() - 1);
      ts = y.getTime();
    }
    return ts;
  }, [wake, now]);

  const at = (min: number) => anchor + min * MIN;
  const nowMin = (now - anchor) / MIN;
  const current = plan.blocks.find((b) => nowMin >= b.from && nowMin < b.to);
  const next = current ? plan.blocks[plan.blocks.indexOf(current) + 1] : undefined;

  // Фактическое пробуждение из ленты: последний длинный (≥3 ч) сон, закончившийся за последние 16 часов
  const actualWake = useMemo(() => {
    const e = events.find((x) => x.type === 'sleep' && x.end && x.end <= now && now - x.end < 16 * 3600000 && x.end - x.start >= 3 * 3600000);
    return e?.end ? fmtTime(e.end) : null;
  }, [events, now]);

  const range = (a: number, b: number) => `${Math.round(a)}–${Math.round(b)}`;
  const hrs = (min: number) => (min / 60).toFixed(1).replace('.', ',').replace(',0', '');
  const fmtWin = (min: number) => fmtDur(min * MIN);

  const norm = plan.norm;

  return (
    <div>
      <div className="hero">
        <div className="relative z-[1]">
          <div className="text-[12px] font-extrabold uppercase tracking-wider opacity-80">
            Режим сна · {monthLabel(months).replace(' (новорождённый)', '').replace(' (2 года и старше)', '')}
          </div>
          <div className="mt-1 text-[34px] font-extrabold leading-none">
            ~{hrs(plan.totalMin)} <span className="text-lg opacity-80">ч сна в сутки</span>
          </div>
          <div className="mt-2 text-[13px] font-semibold opacity-90">
            Ориентир по возрасту: {norm.totalRange[0]}–{norm.totalRange[1]} ч · дневных снов: {plan.napCount}
          </div>
          {current && (
            <div className="pill mt-3">
              {ICONS[current.kind]} Сейчас по плану: {current.kind === 'wake' ? 'бодрствование' : current.kind === 'nap' ? 'дневной сон' : 'ночной сон'} · до{' '}
              {fmtTime(at(current.to))}
              {next && ` → затем ${next.kind === 'nap' ? 'сон' : next.kind === 'night' ? 'ночной сон' : 'бодрствование'}`}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="title">Настройки прогноза</div>

        <label className="f" style={{ marginTop: 0 }}>
          Возраст малыша
        </label>
        <div className="flex items-center gap-2">
          <button
            className="ghost"
            aria-label="Младше"
            disabled={months <= 0}
            onClick={() => {
              setCustomAge(true);
              setMonths((m) => Math.max(0, m - 1));
            }}
          >
            ‹
          </button>
          <select
            value={months}
            onChange={(e) => {
              setCustomAge(true);
              setMonths(Number(e.target.value));
            }}
            className="flex-1 font-bold"
          >
            {Array.from({ length: MAX_MONTHS + 1 }, (_, i) => (
              <option key={i} value={i}>
                {monthLabel(i)}
              </option>
            ))}
          </select>
          <button
            className="ghost"
            aria-label="Старше"
            disabled={months >= MAX_MONTHS}
            onClick={() => {
              setCustomAge(true);
              setMonths((m) => Math.min(MAX_MONTHS, m + 1));
            }}
          >
            ›
          </button>
        </div>
        {age.known ? (
          <div className="hint mt-1.5">
            {profile.name}: {age.text}
            {customAge && months !== defaultMonths && (
              <>
                {' · '}
                <button className="font-extrabold text-[color:var(--primary)]" onClick={() => setCustomAge(false)}>
                  вернуть возраст профиля
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="hint mt-1.5">
            Укажите дату рождения в профиле, чтобы возраст подставлялся сам.{' '}
            <button className="font-extrabold text-[color:var(--primary)]" onClick={() => openSheet({ kind: 'profile', id: profile.id })}>
              Указать
            </button>
          </div>
        )}

        <label className="f">Во сколько малыш просыпается утром</label>
        <div className="flex items-center gap-2">
          <input type="time" value={wake} onChange={(e) => e.target.value && setWake(e.target.value)} className="flex-1 text-center font-bold tabular" />
          {actualWake && actualWake !== wake && (
            <button className="ghost" onClick={() => setWake(actualWake)}>
              Сегодня в {actualWake}
            </button>
          )}
        </div>
        <div className="hint mt-1.5">
          🕒 Время местное: {tzLabel()}. Сейчас {fmtTime(now)}.
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="stat">
          <div className="l">🌙 Ночной сон</div>
          <div className="v">{hrs(plan.nightMin)} ч</div>
          <div className="s">
            {fmtTime(at(plan.bedAt))} → {fmtTime(at(24 * 60))}
          </div>
        </div>
        <div className="stat">
          <div className="l">😴 Дневной сон</div>
          <div className="v">{hrs(plan.napMin)} ч</div>
          <div className="s">
            {plan.napCount} {plan.napCount === 1 ? 'сон' : plan.napCount < 5 ? 'сна' : 'снов'}
          </div>
        </div>
        <div className="stat">
          <div className="l">☀️ Бодрствование</div>
          <div className="v">{hrs(plan.awakeMin)} ч</div>
          <div className="s">днём, между снами</div>
        </div>
        <div className="stat">
          <div className="l">⏱ Окно бодрствования</div>
          <div className="v">
            {plan.wakeMin[0] === plan.wakeMin[1] ? hrs(plan.wakeMin[0]) : `${hrs(plan.wakeMin[0])}–${hrs(plan.wakeMin[1])}`} ч
          </div>
          <div className="s">укладывать за 10–15 мин</div>
        </div>
      </div>

      <div className="card mt-3.5">
        <div className="title">Сутки на одной полосе</div>
        <div className="relative">
          <div className="flex h-7 overflow-hidden rounded-full bg-[color:var(--chip)]">
            {plan.blocks.map((b, i) => (
              <div
                key={i}
                title={`${fmtTime(at(b.from))}–${fmtTime(at(b.to))} · ${b.label}`}
                style={{ width: `${((b.to - b.from) / (24 * 60)) * 100}%`, background: COLORS[b.kind] }}
                className={cn('h-full', i > 0 && 'border-l-2 border-[color:var(--card)]')}
              />
            ))}
          </div>
          {nowMin >= 0 && nowMin <= 24 * 60 && (
            <div
              className="pointer-events-none absolute -top-1.5 h-10 w-[3px] rounded bg-[color:var(--text)]"
              style={{ left: `calc(${(nowMin / (24 * 60)) * 100}% - 1.5px)` }}
              aria-label="Сейчас"
            />
          )}
        </div>
        <div className="mini mt-1.5 flex justify-between tabular">
          <span>{fmtTime(at(0))}</span>
          <span>{fmtTime(at(6 * 60))}</span>
          <span>{fmtTime(at(12 * 60))}</span>
          <span>{fmtTime(at(18 * 60))}</span>
          <span>{fmtTime(at(24 * 60))}</span>
        </div>
        <div className="mini mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <span>
            <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: COLORS.wake }} />
            бодрствует
          </span>
          <span>
            <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: COLORS.nap }} />
            дневной сон
          </span>
          <span>
            <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: COLORS.night }} />
            ночной сон
          </span>
          <span>
            <i className="mr-1 inline-block h-2.5 w-[3px] rounded align-middle" style={{ background: 'var(--text)', height: 12 }} />
            сейчас
          </span>
        </div>
      </div>

      <div className="card">
        <div className="title">Расписание дня</div>
        {plan.blocks.map((b, i) => {
          const isNow = current === b;
          const dur = (b.to - b.from) * MIN;
          const isNight = b.kind === 'night';
          return (
            <div
              key={i}
              className={cn('event', isNow && '!-mx-2 !w-[calc(100%+16px)] rounded-2xl !px-2')}
              style={isNow ? { background: 'color-mix(in srgb, var(--primary) 12%, var(--card))' } : undefined}
            >
              <div className="dot" style={{ background: `color-mix(in srgb, ${COLORS[b.kind]} 22%, var(--card))` }}>
                {ICONS[b.kind]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="tabular font-extrabold">
                  {fmtTime(at(b.from))} — {fmtTime(at(b.to))}
                  {isNight && <span className="mini"> (до утра)</span>}
                </div>
                <div className="mini">
                  {b.label}
                  {b.kind === 'night' && norm.nightWake > 0 && ` · с учётом ~${fmtDur(norm.nightWake * MIN)} ночных пробуждений`}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[13px] font-extrabold" style={{ color: b.kind === 'wake' ? 'var(--diaper)' : b.kind === 'nap' ? 'var(--sleep)' : 'var(--primary)' }}>
                  {fmtWin(b.to - b.from)}
                </div>
                {isNow && <div className="mini pulse">сейчас</div>}
                {!isNow && b.kind === 'wake' && dur > 0 && <div className="mini">окно</div>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="title">О режиме в этом возрасте</div>
        <div className="text-[14px] font-semibold leading-relaxed">{norm.note}</div>
        <div className="hint mt-2">
          Окна бодрствования: {norm.wake.map((w) => fmtWin(w)).join(' · ')}. Всего сна за сутки в норме {range(norm.totalRange[0], norm.totalRange[1])} ч.
        </div>
      </div>

      <div className="hint px-1 text-[12px]">
        Это усреднённый ориентир, а не жёсткое расписание: ребёнок может спать и меньше, и больше. Подстраивайтесь под признаки усталости малыша и время подъёма. Если вас беспокоит сон —
        обсудите это с педиатром.
      </div>
    </div>
  );
}
