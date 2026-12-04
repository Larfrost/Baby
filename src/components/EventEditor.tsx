import { useState } from 'react';
import { useApp } from '../lib/store';
import { Field, Seg, Sheet, SheetHeader, Stepper } from './ui';
import { HOUR, MIN, fromLocalInput, toLocalInput, uid } from '../lib/time';
import { EVENT_META } from '../lib/events';
import type { BabyEvent, DiaperKind, EventType, MilkType, Side } from '../types';

export default function EventEditor({ id, type: presetType }: { id?: string; type?: EventType }) {
  const { state, profile, closeSheet, saveEvent, deleteEvent, showToast, setLast } = useApp();
  const ex = id ? state.events.find((e) => e.id === id) : undefined;
  const tnow = Date.now();

  const [type, setType] = useState<EventType>(ex?.type || presetType || 'bottle');
  const defStart = ex
    ? ex.start
    : type === 'sleep'
      ? tnow - HOUR
      : type === 'nursing' || type === 'pumping'
        ? tnow - 15 * MIN
        : tnow;
  const [start, setStart] = useState(toLocalInput(defStart));
  const [end, setEnd] = useState(toLocalInput(ex?.end || ex?.start || tnow));
  const [side, setSide] = useState<Side>(ex?.segments?.[0]?.side || state.last.breastSide || 'L');
  const [ml, setMl] = useState<number | ''>(ex?.amountMl ?? (type === 'pumping' ? state.last.pumpAmount : state.last.bottleAmount));
  const [milk, setMilk] = useState<MilkType>(ex?.milkType || 'breastmilk');
  const [food, setFood] = useState(ex?.food || '');
  const [grams, setGrams] = useState<number | ''>(ex?.amount ?? '');
  const [firstTime, setFirstTime] = useState(!!ex?.firstTime);
  const [kind, setKind] = useState<DiaperKind>(ex?.kind || state.last.diaper || 'wet');
  const [pside, setPside] = useState<Side | 'both'>(ex?.side || 'both');
  const [temp, setTemp] = useState<number | ''>(ex?.valueC ?? 36.6);
  const [medName, setMedName] = useState(ex?.name || '');
  const [dose, setDose] = useState(ex?.dose || '');
  const [weight, setWeight] = useState<number | ''>(ex?.weightKg ?? '');
  const [height, setHeight] = useState<number | ''>(ex?.heightCm ?? '');
  const [head, setHead] = useState<number | ''>(ex?.headCm ?? '');
  const [note, setNote] = useState(type === 'note' ? ex?.text || '' : ex?.note || '');

  const hasEnd = type === 'sleep' || type === 'nursing' || type === 'pumping';
  const num = (v: number | '') => (Number(v) > 0 ? Number(v) : ('' as const));

  const onType = (t: EventType) => {
    setType(t);
    if (!ex) {
      const n = Date.now();
      if (t === 'sleep') {
        setStart(toLocalInput(n - HOUR));
        setEnd(toLocalInput(n));
      } else if (t === 'nursing' || t === 'pumping') {
        setStart(toLocalInput(n - 15 * MIN));
        setEnd(toLocalInput(n));
      } else setStart(toLocalInput(n));
      if (t === 'pumping') setMl(state.last.pumpAmount);
      if (t === 'bottle') setMl(state.last.bottleAmount);
    }
  };

  const save = () => {
    const s = fromLocalInput(start);
    if (!s) return showToast('Укажите время');
    const ev: BabyEvent = { id: ex?.id || uid(), profileId: ex?.profileId || profile.id, type, start: s, note: note.trim() };
    if (hasEnd) {
      const e = fromLocalInput(end);
      if (!e || e < s) return showToast('Окончание раньше начала');
      ev.end = e;
    }
    if (type === 'nursing') {
      ev.segments = [{ side, start: s, end: ev.end }];
      setLast({ breastSide: side });
    }
    if (type === 'bottle') {
      ev.amountMl = num(ml);
      ev.milkType = milk;
      if (num(ml)) setLast({ bottleAmount: Number(ml) });
    }
    if (type === 'solids') {
      ev.food = food.trim();
      ev.amount = num(grams);
      ev.firstTime = firstTime;
    }
    if (type === 'diaper') {
      ev.kind = kind;
      setLast({ diaper: kind });
    }
    if (type === 'pumping') {
      ev.amountMl = num(ml);
      ev.side = pside;
      if (num(ml)) setLast({ pumpAmount: Number(ml) });
    }
    if (type === 'temp') {
      if (!(Number(temp) > 0)) return showToast('Укажите температуру');
      ev.valueC = Number(temp);
    }
    if (type === 'med') {
      ev.name = medName.trim();
      ev.dose = dose.trim();
    }
    if (type === 'growth') {
      ev.weightKg = num(weight);
      ev.heightCm = num(height);
      ev.headCm = num(head);
      if (!ev.weightKg && !ev.heightCm && !ev.headCm) return showToast('Укажите хотя бы одно значение');
    }
    if (type === 'note') {
      if (!note.trim()) return showToast('Введите текст заметки');
      ev.text = note.trim();
      ev.note = '';
    }
    saveEvent(ev);
    closeSheet();
    showToast(type === 'growth' ? '📏 Измерения сохранены' : 'Сохранено');
  };

  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title={ex ? 'Редактировать запись' : 'Новая запись'} onClose={closeSheet} />
      <Field label="Тип" first>
        <select value={type} onChange={(e) => onType(e.target.value as EventType)}>
          {Object.entries(EVENT_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.icon} {v.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label={hasEnd ? 'Начало' : 'Время'}>
        <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
      </Field>
      {hasEnd && (
        <Field label="Окончание">
          <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      )}

      {type === 'nursing' && (
        <Field label="Грудь">
          <Seg value={side} onChange={setSide} options={[['L', 'Левая'], ['R', 'Правая']]} />
        </Field>
      )}

      {type === 'bottle' && (
        <>
          <Field label="Объём, мл">
            <Stepper value={ml} onChange={setMl} />
          </Field>
          <Field label="Тип молока">
            <Seg value={milk} onChange={setMilk} options={[['breastmilk', 'Грудное'], ['formula', 'Смесь'], ['mixed', 'Смешанное']]} />
          </Field>
        </>
      )}

      {type === 'solids' && (
        <>
          <Field label="Продукт">
            <input value={food} onChange={(e) => setFood(e.target.value)} placeholder="Например: яблоко" />
          </Field>
          <Field label="Количество, г">
            <input type="number" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value === '' ? '' : Number(e.target.value))} />
          </Field>
          <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={firstTime} onChange={(e) => setFirstTime(e.target.checked)} />
            Первый раз пробуем 🌟
          </label>
        </>
      )}

      {type === 'diaper' && (
        <Field label="Вид">
          <Seg
            value={kind}
            onChange={setKind}
            options={[['wet', 'Мокрый'], ['dirty', 'Грязный'], ['mixed', 'Смеш.'], ['dry', 'Сухой']]}
          />
        </Field>
      )}

      {type === 'pumping' && (
        <>
          <Field label="Объём, мл">
            <Stepper value={ml} onChange={setMl} />
          </Field>
          <Field label="Сторона">
            <Seg value={pside} onChange={setPside} options={[['both', 'Обе'], ['L', 'Левая'], ['R', 'Правая']]} />
          </Field>
        </>
      )}

      {type === 'temp' && (
        <Field label="Температура, °C">
          <Stepper value={temp} onChange={(v) => setTemp(v === '' ? '' : +Number(v).toFixed(1))} step={0.1} />
        </Field>
      )}

      {type === 'med' && (
        <>
          <Field label="Название">
            <input value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Например: витамин D" />
          </Field>
          <Field label="Доза">
            <input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Например: 1 капля" />
          </Field>
        </>
      )}

      {type === 'growth' && (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="f">Вес, кг</label>
            <input type="number" step="0.01" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value === '' ? '' : Number(e.target.value))} />
          </div>
          <div>
            <label className="f">Рост, см</label>
            <input type="number" step="0.1" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value === '' ? '' : Number(e.target.value))} />
          </div>
          <div>
            <label className="f">Голова, см</label>
            <input type="number" step="0.1" inputMode="decimal" value={head} onChange={(e) => setHead(e.target.value === '' ? '' : Number(e.target.value))} />
          </div>
        </div>
      )}

      <Field label={type === 'note' ? 'Текст заметки' : 'Заметка'}>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно" />
      </Field>

      <div className="mt-5 flex gap-2.5">
        {ex && (
          <button
            className="danger"
            onClick={() => {
              deleteEvent(ex.id);
              closeSheet();
            }}
          >
            Удалить
          </button>
        )}
        <button className="primary" onClick={save}>
          Сохранить
        </button>
      </div>
    </Sheet>
  );
}
