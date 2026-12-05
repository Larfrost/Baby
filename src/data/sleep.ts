/**
 * Ориентировочный режим сна по возрасту (в месяцах).
 * Источники ориентиров: рекомендации AASM / National Sleep Foundation и
 * общепринятые схемы окон бодрствования для детей 0–24 мес.
 *
 * wake  — окна бодрствования (мин): после подъёма, между снами, перед ночным сном
 * naps  — длительность дневных снов (мин)
 * nightWake — суммарно бодрствования ночью (мин): кормления, укачивания
 * totalRange — ориентир суммарного сна за сутки (часы)
 */
export interface SleepNorm {
  m: number;
  wake: number[]; // length = naps.length + 1
  naps: number[];
  nightWake: number;
  totalRange: [number, number];
  note: string;
}

export const SLEEP_NORMS: SleepNorm[] = [
  { m: 0, wake: [45, 55, 60, 60, 60, 70], naps: [120, 90, 90, 75, 60], nightWake: 120, totalRange: [16, 18], note: 'Новорождённый спит «по требованию»: сны от 20 минут до 3 часов, ночью 2–4 кормления. Режим пока ориентировочный — смотрите на малыша, а не на часы.' },
  { m: 1, wake: [50, 60, 65, 70, 75, 80], naps: [100, 90, 90, 60, 45], nightWake: 90, totalRange: [15.5, 17], note: 'Появляются первые закономерности. Дневные сны всё ещё короткие и непредсказуемые, 4–5 штук. Ночью 2–3 кормления.' },
  { m: 2, wake: [70, 80, 85, 90, 95], naps: [90, 90, 75, 60], nightWake: 60, totalRange: [15, 16], note: 'Окна бодрствования растут до 1–1,5 часов. Вечером можно вводить ритуал засыпания. Ночью 1–2 кормления.' },
  { m: 3, wake: [80, 90, 100, 105, 110], naps: [90, 90, 60, 45], nightWake: 45, totalRange: [14, 16], note: 'Сон консолидируется: ночной отрезок удлиняется. Часто бывает «регресс 3–4 месяцев» — это нормально.' },
  { m: 4, wake: [85, 95, 100, 105, 110], naps: [90, 90, 60, 45], nightWake: 45, totalRange: [14, 15], note: 'Режим 3–4 сна. Следите за признаками усталости: потирание глаз, зевота, «затуманенный» взгляд.' },
  { m: 5, wake: [105, 120, 130, 150], naps: [90, 90, 45], nightWake: 45, totalRange: [13.5, 15], note: 'Обычно остаётся 3 дневных сна, последний — короткий «закатный», чтобы дотянуть до вечера.' },
  { m: 6, wake: [120, 130, 140, 150], naps: [75, 75, 45], nightWake: 45, totalRange: [13, 14.5], note: '3 дневных сна. Многие дети уже могут спать ночью 10–11 часов, ночные кормления зависят от малыша.' },
  { m: 7, wake: [130, 140, 150, 160], naps: [90, 75, 30], nightWake: 30, totalRange: [13, 14], note: 'Третий сон становится совсем коротким — это подготовка к переходу на 2 дневных сна.' },
  { m: 8, wake: [160, 190, 225], naps: [85, 70], nightWake: 15, totalRange: [13, 14.5], note: 'Переход на 2 дневных сна. Если нужен короткий третий сон — оставляйте его до 20–30 минут.' },
  { m: 9, wake: [170, 195, 225], naps: [85, 75], nightWake: 15, totalRange: [12.5, 14], note: '2 дневных сна по 1–2 часа. Утреннее окно самое короткое, вечернее — самое длинное.' },
  { m: 10, wake: [175, 195, 225], naps: [90, 75], nightWake: 15, totalRange: [12.5, 14], note: 'Стабильный режим из 2 снов. Возможен «регресс 10 месяцев» из-за ползания и вставания.' },
  { m: 11, wake: [180, 195, 220], naps: [90, 75], nightWake: 15, totalRange: [12, 14], note: '2 дневных сна. Ночной сон 10–11 часов, ночные кормления постепенно уходят.' },
  { m: 12, wake: [180, 200, 230], naps: [90, 75], nightWake: 15, totalRange: [12, 14], note: 'К году большинство малышей спят 2 раза днём. Переход на 1 сон начнётся не раньше 14–15 месяцев.' },
  { m: 13, wake: [190, 205, 235], naps: [85, 70], nightWake: 10, totalRange: [12, 14], note: '2 дневных сна. Если малыш начал отказываться от второго — это сигнал скорого перехода.' },
  { m: 14, wake: [195, 215, 240], naps: [80, 65], nightWake: 10, totalRange: [11.5, 14], note: 'Идёт подготовка к переходу на 1 сон: второй сон короче, а окна — длиннее.' },
  { m: 15, wake: [330, 300], naps: [120], nightWake: 10, totalRange: [11.5, 14], note: 'Переход на 1 дневной сон (бывает от 13 до 18 мес.). В дни перехода можно ложиться раньше — около 18:30–19:00.' },
  { m: 18, wake: [335, 315], naps: [110], nightWake: 0, totalRange: [11.5, 14], note: '1 дневной сон после обеда, 1,5–2,5 часа. Бодрствование до и после сна — по 5–5,5 часов.' },
  { m: 21, wake: [345, 320], naps: [100], nightWake: 0, totalRange: [11, 14], note: '1 дневной сон. Бодрствовать перед сном нужно 5,5–6 часов, чтобы ночь не сбилась.' },
  { m: 24, wake: [360, 330], naps: [90], nightWake: 0, totalRange: [11, 14], note: '1 дневной сон 1–2 часа. Не давайте спать днём позже 15:30–16:00, чтобы не сбить засыпание вечером.' },
];

export function normForMonths(months: number): SleepNorm {
  let r = SLEEP_NORMS[0];
  for (const n of SLEEP_NORMS) if (months >= n.m) r = n;
  return r;
}

export type PlanKind = 'wake' | 'nap' | 'night';
export interface PlanBlock {
  kind: PlanKind;
  /** минуты от момента подъёма */
  from: number;
  to: number;
  label: string;
}

export interface SleepPlan {
  norm: SleepNorm;
  blocks: PlanBlock[];
  napCount: number;
  awakeMin: number;
  napMin: number;
  nightMin: number; // ночной сон за вычетом ночных бодрствований
  nightSpanMin: number;
  totalMin: number;
  bedAt: number; // минуты от подъёма до укладывания
  wakeMin: [number, number];
}

export function buildPlan(months: number): SleepPlan {
  const norm = normForMonths(months);
  const blocks: PlanBlock[] = [];
  let t = 0;
  norm.wake.forEach((w, i) => {
    blocks.push({ kind: 'wake', from: t, to: t + w, label: i === 0 ? 'Бодрствование после подъёма' : i === norm.wake.length - 1 ? 'Бодрствование перед ночным сном' : 'Бодрствование' });
    t += w;
    if (i < norm.naps.length) {
      blocks.push({ kind: 'nap', from: t, to: t + norm.naps[i], label: `Дневной сон ${i + 1}` });
      t += norm.naps[i];
    }
  });
  const bedAt = t;
  const nightSpanMin = 24 * 60 - bedAt;
  blocks.push({ kind: 'night', from: bedAt, to: 24 * 60, label: 'Ночной сон' });
  const awakeMin = norm.wake.reduce((a, b) => a + b, 0);
  const napMin = norm.naps.reduce((a, b) => a + b, 0);
  const nightMin = Math.max(0, nightSpanMin - norm.nightWake);
  return {
    norm,
    blocks,
    napCount: norm.naps.length,
    awakeMin,
    napMin,
    nightMin,
    nightSpanMin,
    totalMin: napMin + nightMin,
    bedAt,
    wakeMin: [Math.min(...norm.wake), Math.max(...norm.wake)],
  };
}
