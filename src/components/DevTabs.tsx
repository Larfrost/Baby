import { useEffect, useMemo, useState } from 'react';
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

type MemoryEntry = { id: string; profileId: string; createdAt: number; title: string; note: string; photo?: Blob };

function openMemoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('baby-memory-journal', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('memories')) db.createObjectStore('memories', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getMemories(profileId: string): Promise<MemoryEntry[]> {
  const db = await openMemoryDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('memories', 'readonly').objectStore('memories').getAll();
    request.onsuccess = () => resolve((request.result as MemoryEntry[]).filter((x) => x.profileId === profileId).sort((a, b) => b.createdAt - a.createdAt));
    request.onerror = () => reject(request.error);
  });
}

async function putMemory(entry: MemoryEntry): Promise<void> {
  const db = await openMemoryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('memories', 'readwrite');
    tx.objectStore('memories').put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function removeMemory(id: string): Promise<void> {
  const db = await openMemoryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('memories', 'readwrite');
    tx.objectStore('memories').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function compressMemoryPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Не удалось обработать фото');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Не удалось сжать фото')), 'image/jpeg', 0.76));
}

export function MemoriesTab() {
  const { profile, showToast } = useApp();
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  const refresh = async () => {
    try { setMemories(await getMemories(profile.id)); }
    catch { showToast('Не удалось открыть дневник на этом устройстве'); }
  };

  useEffect(() => { void refresh(); }, [profile.id]);
  useEffect(() => {
    const urls: Record<string, string> = {};
    memories.forEach((m) => { if (m.photo) urls[m.id] = URL.createObjectURL(m.photo); });
    setPhotoUrls(urls);
    return () => Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
  }, [memories]);

  const save = async () => {
    if (!title.trim()) { showToast('Добавьте название момента'); return; }
    setBusy(true);
    try {
      const photoBlob = photo ? await compressMemoryPhoto(photo) : undefined;
      await putMemory({ id: 'memory-' + Date.now(), profileId: profile.id, createdAt: Date.now(), title: title.trim(), note: note.trim(), photo: photoBlob });
      setTitle('');
      setNote('');
      setPhoto(null);
      const input = document.getElementById('memory-photo-input') as HTMLInputElement | null;
      if (input) input.value = '';
      await refresh();
      showToast('Момент сохранён ❤️');
    } catch {
      showToast('Не удалось сохранить. Проверьте свободное место на устройстве.');
    } finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!confirm('Удалить этот памятный момент?')) return;
    try { await removeMemory(id); await refresh(); showToast('Момент удалён'); }
    catch { showToast('Не удалось удалить момент'); }
  };

  return (
    <div>
      <div className="card">
        <div className="title">Новый памятный момент</div>
        <div className="mini mb-3">Фото и заметки хранятся локально на этом устройстве и привязаны к профилю ребёнка.</div>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: первая улыбка" maxLength={60} />
        <textarea className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Что хочется запомнить?" rows={3} />
        <label className="mt-3 block text-sm font-bold" htmlFor="memory-photo-input">📷 Добавить фото (необязательно)</label>
        <input id="memory-photo-input" className="mt-1" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
        {photo && <div className="mini mt-1">Выбрано: {photo.name}</div>}
        <button className="primary mt-3 w-full" disabled={busy || !title.trim()} onClick={() => void save()}>{busy ? 'Сохраняем…' : 'Сохранить момент'}</button>
      </div>
      <div className="card">
        <div className="title">История {profile.name}</div>
        {memories.length === 0 ? <div className="empty">Пока нет памятных моментов. Сохраните первое воспоминание ✨</div> : (
          <div className="grid gap-3">
            {memories.map((m) => (
              <article key={m.id} className="rounded-2xl p-3" style={{ background: 'var(--soft)' }}>
                {photoUrls[m.id] && <img src={photoUrls[m.id]} alt={m.title} className="mb-3 max-h-64 w-full rounded-xl object-cover" />}
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold">{m.title}</div>
                    <div className="mini">{new Date(m.createdAt).toLocaleDateString('ru-RU')}</div>
                    {m.note && <p className="mt-2 whitespace-pre-wrap text-sm">{m.note}</p>}
                  </div>
                  <button className="ghost" onClick={() => void remove(m.id)} aria-label="Удалить момент">🗑️</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      <div className="hint px-1 text-[11px]">Важно: дневник пока хранится только в браузере этого устройства. Он не синхронизируется между родителями и не входит в JSON-резервную копию.</div>
    </div>
  );
}
