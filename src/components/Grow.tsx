import { useState } from 'react';
import { cn } from '../utils/cn';
import GrowthTab from './GrowthTab';
import { FoodsTab, IdeasTab, MilestonesTab, VaccinesTab } from './DevTabs';

const TABS = [
  ['growth', '📈 Рост'],
  ['miles', '🏅 Вехи'],
  ['vacc', '💉 Прививки'],
  ['foods', '🥣 Прикорм'],
  ['ideas', '🎈 Идеи'],
] as const;

export default function Grow() {
  const [t, setT] = useState<(typeof TABS)[number][0]>('growth');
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
      {t === 'growth' && <GrowthTab />}
      {t === 'miles' && <MilestonesTab />}
      {t === 'vacc' && <VaccinesTab />}
      {t === 'foods' && <FoodsTab />}
      {t === 'ideas' && <IdeasTab />}
    </div>
  );
}
