import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { ageInfo, fmtDate } from '../lib/time';
import { HEIGHT_BOYS, HEIGHT_GIRLS, WEIGHT_BOYS, WEIGHT_GIRLS, avgCurve, curveAt, type Curve } from '../data/who';
import { cn } from '../utils/cn';
import EventRow from './EventRow';

type Metric = 'weight' | 'height' | 'head';

export default function GrowthTab() {
  const { events, profile, openSheet } = useApp();
  const [metric, setMetric] = useState<Metric>('weight');
  const age = ageInfo(profile.birth);
  const birthTs = profile.birth ? new Date(profile.birth + 'T00:00:00').getTime() : 0;

  const growth = useMemo(() => events.filter((e) => e.type === 'growth').slice().reverse(), [events]);

  const curve: Curve | null = useMemo(() => {
    if (metric === 'head') return null;
    const [b, g] = metric === 'weight' ? [WEIGHT_BOYS, WEIGHT_GIRLS] : [HEIGHT_BOYS, HEIGHT_GIRLS];
    return profile.gender === 'boy' ? b : profile.gender === 'girl' ? g : avgCurve(b, g);
  }, [metric, profile.gender]);

  const key = metric === 'weight' ? 'weightKg' : metric === 'height' ? 'heightCm' : 'headCm';
  const unit = metric === 'weight' ? 'кг' : 'см';
  const points = growth
    .map((e) => ({ x: birthTs ? (e.start - birthTs) / (30.4375 * 86400000) : 0, y: Number(e[key]) || 0, ts: e.start }))
    .filter((p) => p.y > 0 && p.x >= 0);

  const xMax = Math.min(24, Math.max(6, Math.ceil(Math.max(age.monthsFloat, ...points.map((p) => p.x)) + 2)));
  const W = 340;
  const H = 230;
  const pad = { l: 34, r: 10, t: 10, b: 24 };

  const vis = (arr?: number[]) => (arr ? arr.slice(0, xMax + 1) : []);
  const allY = [...vis(curve?.p3), ...vis(curve?.p50), ...vis(curve?.p97), ...points.map((p) => p.y)];
  let yMin = allY.length ? Math.min(...allY) : 0;
  let yMax = allY.length ? Math.max(...allY) : 10;
  const span = yMax - yMin || 1;
  yMin = Math.max(0, yMin - span * 0.05);
  yMax = yMax + span * 0.05;
  const sx = (x: number) => pad.l + (x / xMax) * (W - pad.l - pad.r);
  const sy = (y: number) => H - pad.b - ((y - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  const line = (arr: number[]) => arr.map((y, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');

  let band = '';
  if (curve?.p3 && curve.p97) {
    const lo = vis(curve.p3);
    let back = '';
    for (let i = lo.length - 1; i >= 0; i--) back += ` L${sx(i).toFixed(1)},${sy(lo[i]).toFixed(1)}`;
    band = line(vis(curve.p97)) + back + ' Z';
  }

  const yTicks = 5;
  const xStep = xMax <= 12 ? 1 : xMax <= 18 ? 2 : 3;

  const latest = points[points.length - 1];
  let verdict: { text: string; kind: 'ok' | 'info' | 'warn' } | null = null;
  if (latest && curve && curve.p3 && curve.p97 && latest.x <= 24) {
    const lo = curveAt(curve.p3, latest.x);
    const hi = curveAt(curve.p97, latest.x);
    const med = curveAt(curve.p50, latest.x);
    if (latest.y < lo) verdict = { text: 'Ниже типичного диапазона ВОЗ (3-й процентиль). Обсудите с педиатром.', kind: 'warn' };
    else if (latest.y > hi) verdict = { text: 'Выше типичного диапазона ВОЗ (97-й процентиль). Обсудите с педиатром.', kind: 'warn' };
    else verdict = { text: `В пределах нормы ВОЗ. Медиана для возраста — ${med.toFixed(1)} ${unit}.`, kind: 'ok' };
  }

  const delta = points.length > 1 ? points[points.length - 1].y - points[points.length - 2].y : null;

  return (
    <div>
      <div className="seg mb-3">
        {([['weight', '⚖️ Вес'], ['height', '📏 Рост'], ['head', '🧢 Голова']] as [Metric, string][]).map(([k, l]) => (
          <button key={k} className={cn(metric === k && 'on')} onClick={() => setMetric(k)}>
            {l}
          </button>
        ))}
      </div>

      {!age.known && (
        <div className="banner info">
          <span>🎂</span>
          <div className="flex-1">Укажите дату рождения в профиле, чтобы точки легли на кривые роста по возрасту.</div>
        </div>
      )}

      <div className="card">
        <div className="mb-2 flex items-start justify-between">
          <div>
            <div className="title !mb-0">{metric === 'weight' ? 'Вес' : metric === 'height' ? 'Рост' : 'Окружность головы'} по возрасту</div>
            <div className="mini">
              {curve ? (metric === 'weight' ? 'Серая зона — 3–97 перцентили ВОЗ' : 'Пунктир — медиана ВОЗ') : 'Личная динамика'}
              {profile.gender === 'unknown' && curve ? ' · пол не указан (усреднено)' : ''}
            </div>
          </div>
          {latest && (
            <div className="text-right">
              <div className="text-[22px] font-extrabold leading-none">
                {latest.y} <span className="text-sm">{unit}</span>
              </div>
              {delta !== null && (
                <div className="mini" style={{ color: delta >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
                  {delta >= 0 ? '+' : ''}
                  {delta.toFixed(metric === 'weight' ? 2 : 1)} {unit}
                </div>
              )}
            </div>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const v = yMin + ((yMax - yMin) * i) / yTicks;
            return (
              <g key={i}>
                <line x1={pad.l} x2={W - pad.r} y1={sy(v)} y2={sy(v)} stroke="var(--line)" strokeWidth={1} />
                <text x={pad.l - 4} y={sy(v) + 3} textAnchor="end" fontSize={9} fill="var(--muted)">
                  {v.toFixed(metric === 'weight' ? 1 : 0)}
                </text>
              </g>
            );
          })}
          {Array.from({ length: Math.floor(xMax / xStep) + 1 }, (_, i) => i * xStep).map((m) => (
            <text key={m} x={sx(m)} y={H - 8} textAnchor="middle" fontSize={9} fill="var(--muted)">
              {m}
            </text>
          ))}
          <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize={8} fill="var(--muted)" opacity={0}>
            мес
          </text>
          {band && <path d={band} fill="var(--primary)" opacity={0.12} />}
          {curve && vis(curve.p3).length > 0 && <path d={line(vis(curve.p3))} fill="none" stroke="var(--primary)" strokeWidth={1} opacity={0.35} />}
          {curve && vis(curve.p97).length > 0 && <path d={line(vis(curve.p97))} fill="none" stroke="var(--primary)" strokeWidth={1} opacity={0.35} />}
          {curve && <path d={line(vis(curve.p50))} fill="none" stroke="var(--primary)" strokeWidth={1.5} strokeDasharray="4 3" opacity={0.7} />}
          {points.length > 1 && (
            <path d={points.map((p, i) => `${i ? 'L' : 'M'}${sx(Math.min(p.x, xMax))},${sy(p.y)}`).join(' ')} fill="none" stroke="var(--feed)" strokeWidth={2.5} strokeLinejoin="round" />
          )}
          {points.map((p, i) => (
            <circle key={i} cx={sx(Math.min(p.x, xMax))} cy={sy(p.y)} r={4.5} fill="var(--feed)" stroke="var(--card)" strokeWidth={2} />
          ))}
        </svg>
        <div className="mini text-center">возраст, месяцы</div>

        {!points.length && (
          <div className="hint mt-3 text-center">
            Добавьте первое измерение — и точка появится на графике 📍
          </div>
        )}
        {verdict && (
          <div className={cn('banner mb-0 mt-3', verdict.kind)}>
            <span>{verdict.kind === 'ok' ? '✅' : '⚠️'}</span>
            <div className="flex-1 text-[13px]">{verdict.text}</div>
          </div>
        )}
        <button className="primary mt-3" onClick={() => openSheet({ kind: 'event', type: 'growth' })}>
          + Добавить измерение
        </button>
        <div className="hint mt-2 !text-[11px]">Данные ВОЗ приведены ориентировочно. Каждый ребёнок растёт по-своему — оценку даёт педиатр.</div>
      </div>

      <div className="card">
        <div className="title">История измерений</div>
        {growth.length ? (
          growth
            .slice()
            .reverse()
            .map((e) => <EventRow key={e.id} e={e} showDay />)
        ) : (
          <div className="empty">Измерений пока нет</div>
        )}
        {growth.length > 0 && <div className="mini mt-2">Последнее: {fmtDate(growth[growth.length - 1].start)}</div>}
      </div>
    </div>
  );
}
