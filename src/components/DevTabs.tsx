import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { DAY, ageInfo, fmtDate, fmtDateShort, startOfDay } from '../lib/time';
import { AGE_BANDS, AREA_META, FIRST_FOODS, MILESTONES, VACCINES, bandForAge } from '../data/content';
import { cn } from '../utils/cn';

export function MilestonesTab() {
  const { state, profile, toggleMilestone, showToast } = useApp();
  const done = state.milestones[profile.id] || {};
  const age = ageInfo(profile.birth);
  const total = MILESTONES.length;
  const count = MILESTONES.filter((m) => done[m.id]).length;
  const [anim, setAnim] = useState<string | null>(null);

  const months = [...new Set(MILESTONES.map((m) => m.month))];
  const current = MILESTONES.filter((m) => !done[m.id] && m.month <= Math.ceil(age.monthsFloat) + 1 && m.month >= Math.floor(age.monthsFloat) - 1);

  const tap = (id: string, text: string) => {
    const nowDone = toggleMilestone(id);
    if (nowDone) {
      setAnim(id);
      setTimeout(() => setAnim(null), 500);
      showToast('🎉 Новая веха: ' + text);
    }
  };

  const row = (m: (typeof MILESTONES)[0]) => (
    <button key={m.id} className="event" onClick={() => tap(m.id, m.text)}>
      <span className={cn('check', done[m.id] && 'on', anim === m.id && 'pop')}>{done[m.id] ? '✓' : ''}</span>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-bold', done[m.id] && 'opacity-60')}>{m.text}</span>
        <span className="mini block">
          {AREA_META[m.area].icon} {AREA_META[m.area].label}
          {done[m.id] ? ' · ' + fmtDate(done[m.id]) : ''}
        </span>
      </span>
    </button>
  );

  return (
    <div>
      <div className="hero">
        <div className="relative z-[1]">
          <div className="text-[12px] font-extrabold uppercase tracking-wider opacity-80">Достижения {profile.name}</div>
          <div className="mt-1 text-[34px] font-extrabold leading-none">
            {count}
            <span className="text-lg opacity-80"> / {total}</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white transition-all" style={{ width: `${(count / total) * 100}%` }} />
          </div>
          <div className="mt-2 text-[13px] font-semibold opacity-90">Отмечайте каждое «первое» — это ваш дневник достижений 🏅</div>
        </div>
      </div>

      {age.known && current.length > 0 && (
        <div className="card">
          <div className="title">Ждём в ближайшее время</div>
          {current.slice(0, 5).map(row)}
        </div>
      )}

      {months.map((mo) => (
        <div key={mo} className="card">
          <div className="title">К {mo} {mo === 1 ? 'месяцу' : mo < 5 ? 'месяцам' : 'месяцам'}{mo >= 12 ? ` · ${mo / 12 === Math.floor(mo / 12) ? mo / 12 + ' г.' : (mo / 12).toFixed(1) + ' г.'}` : ''}</div>
          {MILESTONES.filter((m) => m.month === mo).map(row)}
        </div>
      ))}
      <div className="hint px-1 text-[12px]">Это ориентиры, а не экзамен: сроки у каждого малыша свои. Если вы переживаете — поговорите с педиатром.</div>
    </div>
  );
}

export function VaccinesTab() {
  const { state, profile, toggleVaccine, openSheet } = useApp();
  const done = state.vaccines[profile.id] || {};
  const birth = profile.birth ? new Date(profile.birth + 'T00:00:00').getTime() : 0;
  const today = startOfDay(Date.now());

  const items = useMemo(
    () =>
      VACCINES.map((v) => {
        const due = birth ? birth + v.dueDays * DAY : 0;
        let status: 'done' | 'overdue' | 'soon' | 'later' = 'later';
        if (done[v.id]) status = 'done';
        else if (birth && due < today - 14 * DAY) status = 'overdue';
        else if (birth && due <= today + 21 * DAY) status = 'soon';
        return { v, due, status };
      }),
    [birth, done, today],
  );
  const doneCount = items.filter((i) => i.status === 'done').length;
  const overdue = items.filter((i) => i.status === 'overdue').length;
  const next = items.find((i) => i.status === 'soon' || i.status === 'later');

  if (!birth)
    return (
      <div className="card text-center">
        <div className="text-5xl">💉</div>
        <div className="mt-2 font-extrabold">Нужна дата рождения</div>
        <div className="hint">Мы рассчитаем сроки прививок по Национальному календарю.</div>
        <button className="primary mt-3" onClick={() => openSheet({ kind: 'profile', id: profile.id })}>
          Указать дату рождения
        </button>
      </div>
    );

  const badge = (s: string) =>
    s === 'done' ? { t: 'Сделано', c: 'var(--ok)' } : s === 'overdue' ? { t: 'Пропущено?', c: 'var(--danger)' } : s === 'soon' ? { t: 'Скоро', c: 'var(--diaper)' } : { t: 'Впереди', c: 'var(--muted)' };

  return (
    <div>
      <div className="card">
        <div className="title">Календарь прививок</div>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="stat">
            <div className="l">Сделано</div>
            <div className="v">
              {doneCount}/{VACCINES.length}
            </div>
          </div>
          <div className="stat">
            <div className="l">Просрочено</div>
            <div className="v" style={{ color: overdue ? 'var(--danger)' : undefined }}>
              {overdue}
            </div>
          </div>
          <div className="stat">
            <div className="l">Следующая</div>
            <div className="v !text-[15px]">{next ? fmtDateShort(next.due) : '—'}</div>
          </div>
        </div>
        {next && (
          <div className="banner info mb-0 mt-3">
            <span>📅</span>
            <div className="flex-1 text-[13px]">
              Ближайшая: <b>{next.v.name}</b> — около {fmtDate(next.due)}
            </div>
          </div>
        )}
      </div>

      <div className="card">
        {items.map(({ v, due, status }) => {
          const b = badge(status);
          return (
            <button key={v.id} className="event" onClick={() => toggleVaccine(v.id)}>
              <span className={cn('check', status === 'done' && 'on')}>{status === 'done' ? '✓' : ''}</span>
              <span className="min-w-0 flex-1">
                <span className={cn('block font-bold', status === 'done' && 'opacity-60')}>{v.name}</span>
                <span className="mini block">
                  {v.label} · {status === 'done' ? 'сделано ' + fmtDate(done[v.id]) : 'по плану ' + fmtDateShort(due)}
                </span>
              </span>
              <span className="rounded-full px-2 py-1 text-[11px] font-extrabold" style={{ color: b.c, background: `color-mix(in srgb, ${b.c} 14%, var(--card))` }}>
                {b.t}
              </span>
            </button>
          );
        })}
      </div>
      <div className="hint px-1 text-[12px]">
        Схема по Национальному календарю профилактических прививок РФ (упрощённо). Индивидуальный график, противопоказания и схему определяет педиатр.
      </div>
    </div>
  );
}

export function FoodsTab() {
  const { events, openSheet } = useApp();
  const foods = useMemo(() => {
    const map = new Map<string, { name: string; count: number; first: number; note?: string; allergens: Set<string>; reactions: string[] }>();
    events
      .slice()
      .reverse()
      .forEach((e) => {
        if (e.type !== 'solids' || !e.food) return;
        const k = e.food.trim().toLowerCase();
        const cur = map.get(k);
        if (cur) {
          cur.count++;
          if (e.note) cur.note = e.note;
          (e.allergens || []).forEach((a) => cur.allergens.add(a));
          if (e.reaction && e.reaction !== 'none') cur.reactions.push(e.reactionDetails || 'Есть отмеченная реакция');
        } else map.set(k, { name: e.food.trim(), count: 1, first: e.start, note: e.note, allergens: new Set(e.allergens || []), reactions: e.reaction && e.reaction !== 'none' ? [e.reactionDetails || 'Есть отмеченная реакция'] : [] });
      });
    return [...map.values()].sort((a, b) => b.first - a.first);
  }, [events]);
  const tried = new Set(foods.map((f) => f.name.toLowerCase()));
  const todo = FIRST_FOODS.filter((f) => !tried.has(f.toLowerCase()));

  return (
    <div>
      <div className="hero" style={{ background: 'linear-gradient(135deg,#2ec4b6,#7be0b0)' }}>
        <div className="relative z-[1]">
          <div className="text-[12px] font-extrabold uppercase tracking-wider opacity-90">Первый прикорм</div>
          <div className="mt-1 text-[34px] font-extrabold leading-none">
            {foods.length}
            <span className="text-lg opacity-80"> продуктов</span>
          </div>
          <div className="mt-2 text-[13px] font-semibold opacity-95">Новые продукты вводим по одному и следим за реакцией 2–3 дня 🥄</div>
        </div>
      </div>

      <div className="card">
        <div className="title">Уже пробовали</div>
        {foods.length ? (
          foods.map((f) => (
            <div key={f.name} className="event">
              <span className="dot feed">🥣</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{f.name}</span>
                <span className="mini block">
                  впервые {fmtDate(f.first)}
                  {f.note ? ' · ' + f.note : ''}
                </span>
                {f.allergens.size > 0 && <span className="mini mt-1 block">Аллергены: {[...f.allergens].join(', ')}</span>}
                {f.reactions.length > 0 && <span className="mini mt-1 block" style={{ color: 'var(--danger)' }}>⚠️ Реакции: {f.reactions.join('; ')}</span>}
              </span>
              <span className="chip !py-1">×{f.count}</span>
            </div>
          ))
        ) : (
          <div className="empty">Пока ничего. Начните с «Кормление → Прикорм» или выберите продукт ниже.</div>
        )}
      </div>

      <div className="card">
        <div className="title">Идеи для знакомства</div>
        <div className="wrapchips">
          {todo.map((f) => (
            <button key={f} className="chip" onClick={() => openSheet({ kind: 'feed', mode: 'solids', food: f })}>
              + {f}
            </button>
          ))}
        </div>
        <div className="hint mt-3 !text-[12px]">Сроки введения конкретных продуктов (мёд, рыба, яйцо, аллергены) уточняйте у педиатра.</div>
      </div>
    </div>
  );
}

export function IdeasTab() {
  const { profile } = useApp();
  const age = ageInfo(profile.birth);
  const band = bandForAge(age.monthsFloat);
  const idx = AGE_BANDS.indexOf(band);
  const next = AGE_BANDS[idx + 1];
  return (
    <div>
      <div className="hero">
        <div className="relative z-[1]">
          <div className="text-[12px] font-extrabold uppercase tracking-wider opacity-80">Возраст · {age.known ? age.text : 'не указан'}</div>
          <div className="mt-1 text-[24px] font-extrabold leading-tight">{band.title}</div>
          <div className="mt-1 text-[13px] font-semibold opacity-90">Игры и советы, подобранные под этот этап</div>
        </div>
      </div>

      <div className="card">
        <div className="title">Играем и развиваемся</div>
        {band.play.map((p) => (
          <div key={p.title} className="event">
            <span className="dot growth text-[26px]">{p.icon}</span>
            <span className="flex-1">
              <span className="block font-extrabold">{p.title}</span>
              <span className="hint block">{p.text}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="title">Советы для родителей</div>
        <div className="grid gap-2">
          {band.tips.map((t) => (
            <div key={t} className="banner info mb-0">
              <span>💡</span>
              <div className="flex-1 text-[13px]">{t}</div>
            </div>
          ))}
        </div>
      </div>

      {next && (
        <div className="card">
          <div className="title">Скоро: {next.title}</div>
          {next.play.slice(0, 2).map((p) => (
            <div key={p.title} className="event">
              <span className="dot growth">{p.icon}</span>
              <span className="flex-1">
                <span className="block font-bold">{p.title}</span>
                <span className="mini block">{p.text}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
