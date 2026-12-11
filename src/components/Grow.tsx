import { useState } from 'react';
import { cn } from '../utils/cn';
import GrowthTab from './GrowthTab';
import SleepPlanTab from './SleepPlanTab';
import { FoodsTab, IdeasTab, MemoriesTab, MilestonesTab, VaccinesTab } from './DevTabs';

const TABS = [
  ['sleep', '😴 Режим сна'],
  ['growth', '📈 Рост'],
  ['miles', '🏅 Вехи'],
  ['memory', '📸 Дневник'],
  ['vacc', '💉 Прививки'],
  ['foods', '🥣 Прикорм'],
  ['ideas', '🎈 Идеи'],
] as const;

export default function Grow() {
  const [t, setT] = useState<(typeof TABS)[number][0]>('sleep');
  return (
    <div>
      <div className="h1 mb-3">Развитие</div>
      <div className="chips mb-4">
        {TABS.map(([k, l]) => (
          <button key={k} className={cn('chip', t === k && 'on')} onClick={() => setT(k)}>
            {l}
          </button>
        ))}
      </div>
      {t === 'sleep' && <SleepPlanTab />}
      {t === 'growth' && <GrowthTab />}
      {t === 'miles' && <MilestonesTab />}
      {t === 'memory' && <MemoriesTab />}
      {t === 'vacc' && <VaccinesTab />}
      {t === 'foods' && <FoodsTab />}
      {t === 'ideas' && <IdeasTab />}
    </div>
  );
}
