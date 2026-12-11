import { useRef } from 'react';
import { useApp } from '../lib/store';
import { Sheet, SheetHeader } from './ui';
import { ageInfo, fmtDate, fmtDur, fmtTime, startOfDay, DAY } from '../lib/time';
import { eventTitle, summarize } from '../lib/events';
import { cn } from '../utils/cn';

export function buildReport(
  profileName: string,
  birth: string,
  events: ReturnType<typeof useApp>['events'],
  days = 7,
) {
  const today = startOfDay(Date.now());
  const age = ageInfo(birth);
  const lines: string[] = [];
  lines.push(`Отчёт для врача — ${profileName}`);
  lines.push(`Возраст: ${age.text}${birth ? ` (род. ${fmtDate(new Date(birth + 'T00:00:00').getTime())})` : ''}`);
  lines.push(`Период: последние ${days} дн. · ${fmtDate(today - (days - 1) * DAY)} — ${fmtDate(today)}`);
  lines.push('');
  const sums: { d: number; s: ReturnType<typeof summarize> }[] = [];
  for (let i = 0; i < days; i++) sums.push({ d: today - i * DAY, s: summarize(events, today - i * DAY) });
  // Среднее считаем по каждому календарному дню периода, включая дни без записей.
  const n = Math.max(1, days);
  const avg = (f: (s: ReturnType<typeof summarize>) => number) => sums.reduce((a, x) => a + f(x.s), 0) / n;
  lines.push('В СРЕДНЕМ ЗА ДЕНЬ');
  lines.push(`• Кормлений: ${avg((s) => s.feeds).toFixed(1)}`);
  lines.push(`• Смесь/молоко из бутылочки: ${Math.round(avg((s) => s.bottleMl))} мл`);
  lines.push(`• Сон: ${fmtDur(avg((s) => s.sleepMs))} (днём ${fmtDur(avg((s) => s.napMs))}, ночью ${fmtDur(avg((s) => s.nightMs))})`);
  lines.push(`• Подгузников: ${avg((s) => s.diapers).toFixed(1)} (мокрых ${avg((s) => s.wet).toFixed(1)}, грязных ${avg((s) => s.dirty).toFixed(1)})`);
  const from = today - (days - 1) * DAY;
  const rel = events.filter((e) => e.start >= from && e.start < today + DAY);
  const temps = rel.filter((e) => e.type === 'temp');
  const meds = rel.filter((e) => e.type === 'med');
  const growth = rel.filter((e) => e.type === 'growth').slice(0, 3);
  const solidEvents = rel.filter((e) => e.type === 'solids' && e.food);
  const solids = [...new Set(solidEvents.map((e) => e.food))];
  const reactions = solidEvents.filter((e) => e.reaction && e.reaction !== 'none');
  if (temps.length) {
    lines.push('');
    lines.push('ТЕМПЕРАТУРА');
    temps.forEach((e) => lines.push(`• ${fmtDate(e.start)} ${fmtTime(e.start)} — ${e.valueC} °C`));
  }
  if (meds.length) {
    lines.push('');
    lines.push('ЛЕКАРСТВА');
    meds.forEach((e) => lines.push(`• ${fmtDate(e.start)} ${fmtTime(e.start)} — ${e.name || ''} ${e.dose || ''}`));
  }
  if (solids.length) {
    lines.push('');
    lines.push('ПРИКОРМ: ' + solids.join(', '));
  }
  if (reactions.length) {
    lines.push('');
    lines.push('НАБЛЮДАЕМЫЕ РЕАКЦИИ НА ПРОДУКТЫ');
    reactions.forEach((e) => lines.push(`• ${fmtDate(e.start)} ${e.food || ''} — ${e.reactionDetails || 'отмечена реакция'}`));
  }
  if (growth.length) {
    lines.push('');
    lines.push('ИЗМЕРЕНИЯ');
    growth.forEach((e) => lines.push(`• ${fmtDate(e.start)} — ${eventTitle(e).replace('Измерения · ', '')}`));
  }
  return lines.join('\\n');
}

export function ReportSheet() {
  const { closeSheet, events, profile, showToast } = useApp();
  const text = buildReport(profile.name, profile.birth, events, 7);
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Отчёт для врача', text });
        return;
      }
    } catch {
      return;
    }
    copy();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Отчёт скопирован');
    } catch {
      showToast('Не удалось скопировать');
    }
  };
  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="📋 Отчёт для врача" sub="Сводка за 7 дней — покажите педиатру или отправьте партнёру" onClose={closeSheet} />
      <pre className="stat mt-3 max-h-[45vh] overflow-auto whitespace-pre-wrap text-[13px] leading-relaxed" style={{ fontFamily: 'inherit' }}>
        {text}
      </pre>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button className="ghost" onClick={copy}>Копировать</button>
        <button className="primary" onClick={share}>Поделиться</button>
      </div>
    </Sheet>
  );
}

function csvCell(value: unknown) {
  const text = value == null ? '' : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

function buildHandoff(profileName: string, events: ReturnType<typeof useApp>['events'], active: ReturnType<typeof useApp>['active']) {
  const now = Date.now();
  const from = now - 12 * 60 * 60 * 1000;
  const recent = events.filter((e) => e.start >= from && e.start <= now).slice().sort((a, b) => a.start - b.start);
  const lines = [
    `Передача ухода · ${profileName}`,
    `Последние 12 часов · ${new Date(now).toLocaleString('ru-RU')}`,
    '',
  ];
  const types = [
    ['Кормление', (e: (typeof recent)[number]) => e.type === 'nursing' || e.type === 'bottle' || e.type === 'solids'],
    ['Сон', (e: (typeof recent)[number]) => e.type === 'sleep'],
    ['Подгузники', (e: (typeof recent)[number]) => e.type === 'diaper'],
    ['Здоровье', (e: (typeof recent)[number]) => e.type === 'temp' || e.type === 'med'],
    ['Заметки', (e: (typeof recent)[number]) => e.type === 'note'],
  ] as const;
  for (const [label, test] of types) {
    const list = recent.filter(test);
    if (!list.length) continue;
    lines.push(label.toUpperCase());
    list.forEach((e) => lines.push(`• ${new Date(e.start).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} — ${eventTitle(e)}${e.note ? ` · ${e.note}` : ''}`));
    lines.push('');
  }
  if (active.nursing || active.sleep || active.pumping) {
    lines.push('СЕЙЧАС');
    if (active.nursing) lines.push('• Идёт кормление грудью');
    if (active.sleep) lines.push(`• Идёт сон с ${new Date(active.sleep.start).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`);
    if (active.pumping) lines.push('• Идёт сцеживание');
  }
  if (recent.length === 0 && !active.nursing && !active.sleep && !active.pumping) lines.push('За этот период записей нет.');
  return lines.join('\\n');
}

export default function More() {
  const { state, profile, events, active, openSheet, setSettings, importData, resetAll, showToast, switchProfile } = useApp();
  const file = useRef<HTMLInputElement>(null);

  const download = (content: string, name: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const shareHandoff = async () => {
    const text = buildHandoff(profile.name, events, active);
    try {
      if (navigator.share) { await navigator.share({ title: 'Передача ухода', text }); return; }
      await navigator.clipboard.writeText(text);
      showToast('Сводка для близкого скопирована');
    } catch {
      showToast('Не удалось поделиться сводкой');
    }
  };

  const exportJson = () => {
    download(JSON.stringify(state, null, 2), `baby-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    showToast('Резервная копия сохранена');
  };

  const exportCsv = () => {
    const profiles = new Map(state.profiles.map((p) => [p.id, p.name]));
    const rows = [
      ['Дата', 'Время', 'Ребёнок', 'Тип записи', 'Описание', 'Данные записи'],
      ...state.events.slice().sort((a, b) => a.start - b.start).map((e) => [
        new Date(e.start).toLocaleDateString('ru-RU'),
        new Date(e.start).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        profiles.get(e.profileId) || '',
        e.type,
        eventTitle(e),
        JSON.stringify(e),
      ]),
    ];
    const csv = '\\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\\r\\n');
    download(csv, `baby-events-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
    showToast('Таблица записей сохранена');
  };

  const onImport = (f?: File) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) {
      showToast('Файл слишком большой. Максимальный размер — 15 МБ');
      if (file.current) file.current.value = '';
      return;
    }
    if (!confirm('Восстановить данные из этой копии? Текущие записи и настройки будут заменены. Перед этим скачайте копию текущих данных.')) {
      if (file.current) file.current.value = '';
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      try {
        const ok = importData(JSON.parse(String(r.result)));
        showToast(ok ? 'Данные восстановлены из копии' : 'Файл не прошёл проверку. Текущие данные не изменены');
      } catch {
        showToast('Не удалось прочитать файл. Текущие данные не изменены');
      }
    };
    r.onerror = () => showToast('Ошибка чтения файла. Текущие данные не изменены');
    r.readAsText(f);
    if (file.current) file.current.value = '';
  };

  const enableNotif = async (on: boolean) => {
    if (on && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { /* noop */ }
    }
    setSettings({ reminders: on });
  };

  return (
    <div>
      <div className="h1 mb-3">Ещё</div>

      <div className="card">
        <div className="title">Малыши</div>
        {state.profiles.map((p) => (
          <div key={p.id} className="event">
            <button className="avatar" style={{ background: `color-mix(in srgb, ${p.color} 25%, var(--card))` }} onClick={() => switchProfile(p.id)}>
              {p.gender === 'girl' ? '👧' : p.gender === 'boy' ? '👦' : '👶'}
            </button>
            <button className="min-w-0 flex-1 text-left" onClick={() => switchProfile(p.id)}>
              <span className="block font-extrabold">{p.name} {p.id === profile.id && <span className="chip on !px-2 !py-0.5 !text-[10px]">активный</span>}</span>
              <span className="mini block">{ageInfo(p.birth).text}</span>
            </button>
            <button className="ghost" onClick={() => openSheet({ kind: 'profile', id: p.id })}>✎</button>
          </div>
        ))}
        <button className="ghost mt-3 w-full" onClick={() => openSheet({ kind: 'profile', id: undefined })}>Редактировать профиль</button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button className="card !mb-3.5 text-left" onClick={shareHandoff}>
          <div className="text-3xl">🤝</div><div className="mt-1 font-extrabold">Передать смену</div><div className="hint !text-[12px]">Краткая сводка для второго родителя</div>
        </button>
        <button className="card !mb-3.5 text-left" onClick={() => openSheet({ kind: 'report' })}>
          <div className="text-3xl">📋</div><div className="mt-1 font-extrabold">Отчёт для врача</div><div className="hint !text-[12px]">Сводка за неделю одним касанием</div>
        </button>
        <button className="card !mb-3.5 text-left" onClick={() => openSheet({ kind: 'sounds' })}>
          <div className="text-3xl">🎧</div><div className="mt-1 font-extrabold">Звуки для сна</div><div className="hint !text-[12px]">Шум, океан, колыбельная</div>
        </button>
      </div>

      <div className="card">
        <div className="title">Напоминания</div>
        <label className="flex items-center justify-between gap-3">
          <span><span className="block font-bold">Напоминать о кормлении</span><span className="mini block">Уведомление, когда прошло заданное время</span></span>
          <input type="checkbox" checked={state.settings.reminders} onChange={(e) => enableNotif(e.target.checked)} />
        </label>
        <div className="mt-4 flex items-center justify-between">
          <span className="font-bold">Интервал</span>
          <span className="font-extrabold" style={{ color: 'var(--primary)' }}>каждые {state.settings.feedInterval} ч</span>
        </div>
        <input type="range" min={1} max={6} step={0.5} value={state.settings.feedInterval} onChange={(e) => setSettings({ feedInterval: Number(e.target.value) })} />
        <div className="mt-4">
          <div className="font-bold">Тихие часы</div>
          <div className="mini mt-1">В это время напоминания не беспокоят. Если интервал кормления истёк, напоминание появится после окончания тихих часов.</div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className="mini">Начало
              <input className="mt-1" type="time" value={state.settings.quietHoursStart || '22:00'} onChange={(e) => setSettings({ quietHoursStart: e.target.value })} />
            </label>
            <label className="mini">Окончание
              <input className="mt-1" type="time" value={state.settings.quietHoursEnd || '07:00'} onChange={(e) => setSettings({ quietHoursEnd: e.target.value })} />
            </label>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="title">Оформление</div>
        <div className="seg">
          {([['auto', '🌗 Авто'], ['light', '☀️ Светлая'], ['dark', '🌙 Тёмная']] as const).map(([k, l]) => (
            <button key={k} className={cn(state.settings.theme === k && 'on')} onClick={() => setSettings({ theme: k })}>{l}</button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="title">Данные и резервные копии</div>
        <div className="grid grid-cols-2 gap-2.5">
          <button className="ghost" onClick={exportJson}>⬇️ Полная копия</button>
          <button className="ghost" onClick={exportCsv}>📊 Таблица CSV</button>
          <button className="ghost col-span-2" onClick={() => file.current?.click()}>⬆️ Восстановить из копии</button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" className="hide" onChange={(e) => onImport(e.target.files?.[0])} />
        <div className="hint mt-3">
          Данные пока хранятся на этом устройстве ({events.length} записей у {profile.name}). JSON-файл содержит профили и настройки; CSV удобно открыть в таблицах. Перед импортом текущая версия автоматически попадёт в резервную копию.
        </div>
        <button className="danger mt-3 w-full" onClick={() => {
          if (confirm('Удалить ВСЕ данные? Это действие нельзя отменить.')) { resetAll(); showToast('Данные сброшены'); }
        }}>Удалить все данные</button>
      </div>

      <div className="hint px-1 text-center text-[12px]">«Малыш» — трекер для родителей, не медицинское изделие. При сомнениях обращайтесь к врачу.</div>
    </div>
  );
}
