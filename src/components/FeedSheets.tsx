import { useState } from 'react';
import { useApp } from '../lib/store';
import { Field, Seg, Sheet, SheetHeader, Stepper } from './ui';
import { fromLocalInput, toLocalInput, fmtDur } from '../lib/time';
import type { MilkType, Side } from '../types';
import { QUICK_FOODS } from '../data/content';
import { cn } from '../utils/cn';

const ALLERGENS = ['Молоко', 'Яйцо', 'Арахис', 'Орехи', 'Рыба', 'Пшеница', 'Соя', 'Кунжут'] as const;

export function FeedSheet({ mode: initMode, food: initFood }: { mode?: 'nursing' | 'bottle' | 'solids'; food?: string }) {
  const { closeSheet, startNursing, state, addEvent, setLast, showToast, openSheet, events } = useApp();
  const [mode, setMode] = useState<'nursing' | 'bottle' | 'solids'>(initMode || (initFood ? 'solids' : 'nursing'));
  const [ml, setMl] = useState<number | ''>(state.last.bottleAmount || 120);
  const [milk, setMilk] = useState<MilkType>('breastmilk');
  const [when, setWhen] = useState(toLocalInput(Date.now()));
  const [food, setFood] = useState(initFood || '');
  const [grams, setGrams] = useState<number | ''>('');
  const [firstTime, setFirstTime] = useState(false);
  const [note, setNote] = useState('');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [reaction, setReaction] = useState<'none' | 'mild' | 'urgent'>('none');
  const [reactionDetails, setReactionDetails] = useState('');

  const tried = new Set(events.filter((e) => e.type === 'solids' && e.food).map((e) => (e.food || '').toLowerCase()));
  const isNew = food.trim() && !tried.has(food.trim().toLowerCase());

  const saveBottle = () => {
    const start = fromLocalInput(when) || Date.now();
    addEvent({ type: 'bottle', start, amountMl: Number(ml) || '', milkType: milk, note });
    if (Number(ml) > 0) setLast({ bottleAmount: Number(ml) });
    closeSheet();
    showToast(`Бутылочка · ${ml || '?'} мл`);
  };
  const saveSolids = () => {
    const start = fromLocalInput(when) || Date.now();
    addEvent({ type: 'solids', start, food: food.trim(), amount: Number(grams) || '', firstTime: firstTime || !!isNew, allergens, reaction, reactionDetails: reactionDetails.trim(), note });
    closeSheet();
    showToast(isNew && food.trim() ? `🌟 Новый продукт: ${food.trim()}` : 'Прикорм записан');
  };

  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="Кормление" onClose={closeSheet} />
      <Seg
        value={mode}
        onChange={setMode}
        options={[
          ['nursing', '🤱 Грудь'],
          ['bottle', '🍼 Бутылочка'],
          ['solids', '🥣 Прикорм'],
        ]}
      />

      {mode === 'nursing' && (
        <div className="mt-4">
          <div className="title">С какой груди начать?</div>
          <div className="grid grid-cols-2 gap-2.5">
            {(['L', 'R'] as Side[]).map((s) => (
              <button
                key={s}
                className="btn btn-feed"
                onClick={() => {
                  startNursing(s);
                  closeSheet();
                }}
              >
                <span className="ic">🤱</span>
                <span className="sm">{s === 'L' ? 'Левая' : 'Правая'}</span>
                {state.last.breastSide === s && <span className="mini">в прошлый раз</span>}
              </button>
            ))}
          </div>
          <button className="ghost mt-3 w-full" onClick={() => openSheet({ kind: 'event', type: 'nursing' })}>
            Записать вручную (без таймера)
          </button>
        </div>
      )}

      {mode === 'bottle' && (
        <div>
          <Field label="Объём">
            <Stepper value={ml} onChange={setMl} unit="мл" />
          </Field>
          <div className="chips mt-2">
            {[30, 60, 90, 120, 150, 180, 210].map((v) => (
              <button key={v} className={cn('chip', ml === v && 'on')} onClick={() => setMl(v)}>
                {v}
              </button>
            ))}
          </div>
          <Field label="Что в бутылочке">
            <Seg
              value={milk}
              onChange={setMilk}
              options={[
                ['breastmilk', 'Грудное'],
                ['formula', 'Смесь'],
                ['mixed', 'Смешанное'],
              ]}
            />
          </Field>
          <Field label="Время">
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          <Field label="Заметка">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно" />
          </Field>
          <button className="primary mt-4" onClick={saveBottle}>
            Сохранить
          </button>
        </div>
      )}

      {mode === 'solids' && (
        <div>
          <Field label="Продукт">
            <input value={food} onChange={(e) => setFood(e.target.value)} placeholder="Например: яблоко" />
          </Field>
          <div className="chips mt-2">
            {QUICK_FOODS.map((f) => (
              <button key={f} className={cn('chip', food === f && 'on')} onClick={() => setFood(f)}>
                {f}
              </button>
            ))}
          </div>
          {isNew && (
            <div className="banner ok mt-3 mb-0">
              <span>🌟</span>
              <div className="flex-1">
                Новый продукт! Попробуйте с малой порции и понаблюдайте за реакцией 2–3 дня.
              </div>
            </div>
          )}
          <Field label="Количество, г (необязательно)">
            <input type="number" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value === '' ? '' : Number(e.target.value))} />
          </Field>
          <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={firstTime || !!isNew} onChange={(e) => setFirstTime(e.target.checked)} />
            Первый раз пробуем
          </label>
          <Field label="Время">
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          <div className="mt-4">
            <div className="font-bold text-sm">Аллергены в составе</div>
            <div className="mini mt-1">Отметьте ингредиенты, которые есть в продукте. Это журнал наблюдений, не оценка риска.</div>
            <div className="wrapchips mt-2">
              {ALLERGENS.map((item) => (
                <button key={item} type="button" className={cn('chip', allergens.includes(item) && 'on')} onClick={() => setAllergens((prev) => prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item])}>{item}</button>
              ))}
            </div>
          </div>
          <Field label="Наблюдаемая реакция">
            <Seg value={reaction} onChange={setReaction} options={[['none', 'Не заметили'], ['mild', 'Есть симптомы'], ['urgent', 'Сильная реакция']]} />
          </Field>
          {reaction !== 'none' && <Field label="Что заметили и когда">
            <input value={reactionDetails} onChange={(e) => setReactionDetails(e.target.value)} placeholder="Например: покраснение кожи через час" />
          </Field>}
          <Field label="Дополнительная заметка">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Аппетит, консистенция…" />
          </Field>
          <button className="primary mt-4" onClick={saveSolids}>
            Сохранить
          </button>
        </div>
      )}
    </Sheet>
  );
}

export function DiaperSheet() {
  const { closeSheet, quickDiaper, openSheet } = useApp();
  const items: [string, string, 'wet' | 'dirty' | 'mixed' | 'dry'][] = [
    ['💧', 'Мокрый', 'wet'],
    ['💩', 'Грязный', 'dirty'],
    ['💧💩', 'Смешанный', 'mixed'],
    ['✨', 'Сухой', 'dry'],
  ];
  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="Подгузник" sub="Одно касание — и запись сохранена" onClose={closeSheet} />
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {items.map(([ic, l, k]) => (
          <button
            key={k}
            className="btn btn-diaper"
            onClick={() => {
              quickDiaper(k);
              closeSheet();
            }}
          >
            <span className="ic">{ic}</span>
            <span className="sm">{l}</span>
          </button>
        ))}
      </div>
      <button className="ghost mt-3 w-full" onClick={() => openSheet({ kind: 'event', type: 'diaper' })}>
        Указать время вручную
      </button>
    </Sheet>
  );
}

export function PumpSheet() {
  const { closeSheet, startPumping, openSheet } = useApp();
  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="Сцеживание" onClose={closeSheet} />
      <div className="title mt-3">Таймер</div>
      <div className="grid grid-cols-3 gap-2.5">
        {(['L', 'both', 'R'] as const).map((s) => (
          <button
            key={s}
            className="btn btn-pump"
            onClick={() => {
              startPumping(s);
              closeSheet();
            }}
          >
            <span className="ic">🫗</span>
            <span className="sm">{s === 'L' ? 'Левая' : s === 'R' ? 'Правая' : 'Обе'}</span>
          </button>
        ))}
      </div>
      <div className="title mt-4">Без таймера</div>
      <button className="ghost w-full" onClick={() => openSheet({ kind: 'event', type: 'pumping' })}>
        Записать объём вручную
      </button>
    </Sheet>
  );
}

export function PumpFinishSheet() {
  const { closeSheet, active, finishPumping, state } = useApp();
  const p = active.pumping;
  const [amount, setAmount] = useState<number | ''>(state.last.pumpAmount || 60);
  const [side, setSide] = useState<Side | 'both'>(p?.side || 'both');
  const [note, setNote] = useState('');
  if (!p) return null;
  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="Сцеживание завершено" sub={`Длительность: ${fmtDur(Date.now() - p.start)}`} onClose={closeSheet} />
      <Field label="Объём">
        <Stepper value={amount} onChange={setAmount} unit="мл" />
      </Field>
      <Field label="Сторона">
        <Seg
          value={side}
          onChange={setSide}
          options={[
            ['both', 'Обе'],
            ['L', 'Левая'],
            ['R', 'Правая'],
          ]}
        />
      </Field>
      <Field label="Заметка">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно" />
      </Field>
      <button
        className="primary mt-4"
        onClick={() => {
          finishPumping(Number(amount) || '', side, note);
          closeSheet();
        }}
      >
        Сохранить
      </button>
    </Sheet>
  );
}
