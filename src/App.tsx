import { AppProvider, useApp } from './lib/store';
import type { Tab } from './types';
import Home from './components/Home';
import Timeline from './components/Timeline';
import Stats from './components/Stats';
import Grow from './components/Grow';
import More, { ReportSheet } from './components/More';
import { DiaperSheet, FeedSheet, PumpFinishSheet, PumpSheet } from './components/FeedSheets';
import EventEditor from './components/EventEditor';
import { ProfileSheet, WelcomeSheet } from './components/ProfileSheets';
import { MiniPlayer, SoundsSheet } from './components/SoundsSheet';
import { cn } from './utils/cn';

const NAV: [Tab, string, string][] = [
  ['home', '🏠', 'Сегодня'],
  ['timeline', '📋', 'Лента'],
  ['stats', '📊', 'Статистика'],
  ['grow', '🌱', 'Развитие'],
  ['more', '✨', 'Ещё'],
];

function Sheets() {
  const { sheet } = useApp();
  if (!sheet) return null;
  const key = JSON.stringify(sheet);
  switch (sheet.kind) {
    case 'feed':
      return <FeedSheet key={key} mode={sheet.mode} food={sheet.food} />;
    case 'diaper':
      return <DiaperSheet key={key} />;
    case 'pump':
      return <PumpSheet key={key} />;
    case 'pumpFinish':
      return <PumpFinishSheet key={key} />;
    case 'event':
      return <EventEditor key={key} id={sheet.id} type={sheet.type} />;
    case 'profile':
      return <ProfileSheet key={key} id={sheet.id} />;
    case 'sounds':
      return <SoundsSheet key={key} />;
    case 'welcome':
      return <WelcomeSheet key={key} />;
    case 'report':
      return <ReportSheet key={key} />;
  }
}

function Shell() {
  const { tab, setTab, toast, dismissToast } = useApp();
  return (
    <>
      <div id="app-shell">
        {tab === 'home' && <Home />}
        {tab === 'timeline' && <Timeline />}
        {tab === 'stats' && <Stats />}
        {tab === 'grow' && <Grow />}
        {tab === 'more' && <More />}
      </div>

      <MiniPlayer />

      <nav className="navbar">
        <div className="in">
          {NAV.map(([k, i, l]) => (
            <button
              key={k}
              className={cn(tab === k && 'on')}
              onClick={() => {
                setTab(k);
                window.scrollTo({ top: 0 });
              }}
            >
              <span className="e">{i}</span>
              {l}
            </button>
          ))}
        </div>
      </nav>

      <Sheets />

      {toast && (
        <div className="toast" key={toast.id} role="status">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo?.();
                dismissToast();
              }}
            >
              Отменить
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
