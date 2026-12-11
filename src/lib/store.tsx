import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  ActiveTimers,
  AppState,
  BabyEvent,
  DiaperKind,
  MilkType,
  Profile,
  Settings,
  SheetState,
  Side,
  Tab,
} from '../types';
import { HOUR, fmtDur, uid, vibrate } from './time';

const KEY = 'baby-tracker-v3';
const BACKUP_KEY = 'baby-tracker-v3-backup';
export const COLORS = ['#7c6cf0', '#ff7fa2', '#5b8def', '#2ec4b6', '#f2b24a', '#ff7a59'];

function defaultProfile(): Profile {
  return { id: uid(), name: 'Малыш', birth: '', gender: 'unknown', color: COLORS[0], created: Date.now() };
}
function defaultState(): AppState {
  const p = defaultProfile();
  return {
    version: 3,
    profiles: [p],
    currentProfileId: p.id,
    events: [],
    active: {},
    settings: { theme: 'auto', feedInterval: 3, reminders: false, quietHoursStart: '22:00', quietHoursEnd: '07:00', careActivities: ['Прогулка', 'Купание', 'Выкладывание на живот', 'Массаж', 'Витамин D', 'Гигиена'], onboarded: false },
    last: { bottleAmount: 120, pumpAmount: 60, breastSide: 'L', diaper: 'wet' },
    notified: {},
    milestones: {},
    vaccines: {},
  };
}
function normalize(raw: Partial<AppState>): AppState {
  const base = defaultState();
  const s = { ...base, ...raw } as AppState;
  s.version = 3;
  s.profiles = Array.isArray(raw.profiles) && raw.profiles.length ? raw.profiles : base.profiles;
  s.currentProfileId = s.profiles.find((p) => p.id === s.currentProfileId)?.id || s.profiles[0].id;
  s.events = Array.isArray(raw.events) ? raw.events : [];
  s.active = raw.active && typeof raw.active === 'object' ? raw.active : {};
  s.settings = { ...base.settings, ...(raw.settings || {}) };
  s.last = { ...base.last, ...(raw.last || {}) };
  s.notified = raw.notified || {};
  s.milestones = raw.milestones || {};
  s.vaccines = raw.vaccines || {};
  return s;
}
function load(): AppState {
  const parseState = (raw: string | null): AppState | null => {
    if (!raw) return null;
    try {
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return null;
      // существующие пользователи считаются прошедшими онбординг
      const s = normalize(d);
      if (d.events && d.events.length && d.settings && d.settings.onboarded === undefined) s.settings.onboarded = true;
      return s;
    } catch {
      return null;
    }
  };
  try {
    const primary = parseState(localStorage.getItem(KEY));
    if (primary) return primary;
    // Если основное хранилище повреждено, пробуем последнюю резервную копию.
    const backup = parseState(localStorage.getItem(BACKUP_KEY));
    if (backup) return backup;
  } catch {
    // Браузер может запретить доступ к localStorage.
  }
  return defaultState();
}

export interface ToastState {
  id: number;
  msg: string;
  undo?: () => void;
}

export type NewEvent = Omit<BabyEvent, 'id' | 'profileId'> & { id?: string };

interface Ctx {
  state: AppState;
  profile: Profile;
  events: BabyEvent[]; // текущий профиль, новые сверху
  active: ActiveTimers;
  tab: Tab;
  setTab: (t: Tab) => void;
  sheet: SheetState;
  openSheet: (s: SheetState) => void;
  closeSheet: () => void;
  toast: ToastState | null;
  showToast: (msg: string, undo?: () => void) => void;
  dismissToast: () => void;

  addEvent: (e: NewEvent) => string;
  saveEvent: (e: BabyEvent) => void;
  deleteEvent: (id: string) => void;

  startNursing: (side: Side) => void;
  switchNursing: () => void;
  togglePauseNursing: () => void;
  finishNursing: () => void;
  cancelNursing: () => void;
  startSleep: () => void;
  finishSleep: () => void;
  cancelSleep: () => void;
  startPumping: (side: Side | 'both') => void;
  cancelPumping: () => void;
  finishPumping: (amount: number | '', side: Side | 'both', note: string) => void;
  quickDiaper: (kind: DiaperKind) => void;
  quickBottle: (ml: number, milk: MilkType) => void;

  updateProfile: (id: string, patch: Partial<Profile>) => void;
  addProfile: () => string;
  deleteProfile: (id: string) => void;
  switchProfile: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setLast: (patch: Partial<AppState['last']>) => void;
  toggleMilestone: (id: string) => boolean;
  toggleVaccine: (id: string) => void;
  importData: (json: unknown) => boolean;
  resetAll: () => void;
  markNotified: (eventId: string) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('no provider');
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load);
  const [tab, setTab] = useState<Tab>('home');
  const [sheet, setSheet] = useState<SheetState>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      const next = JSON.stringify(state);
      const previous = localStorage.getItem(KEY);
      // Сохраняем предыдущую корректную версию отдельно до обновления основной.
      if (previous && previous !== next) {
        try {
          JSON.parse(previous);
          localStorage.setItem(BACKUP_KEY, previous);
        } catch {
          // Не копируем повреждённые данные в резервную копию.
        }
      }
      localStorage.setItem(KEY, next);
    } catch {
      // При нехватке места последняя корректная резервная копия остаётся нетронутой.
    }
  }, [state]);

  const pid = state.currentProfileId;
  const profile = state.profiles.find((p) => p.id === pid) || state.profiles[0];
  const active = useMemo(() => state.active[pid] || {}, [state.active, pid]);
  const events = useMemo(
    () => state.events.filter((e) => e.profileId === pid).sort((a, b) => (b.start || 0) - (a.start || 0)),
    [state.events, pid],
  );

  const dismissToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((msg: string, undo?: () => void) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), msg, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 2600);
  }, []);

  const openSheet = useCallback((s: SheetState) => setSheet(s), []);
  const closeSheet = useCallback(() => setSheet(null), []);

  const setActive = useCallback(
    (fn: (a: ActiveTimers) => ActiveTimers) =>
      setState((s) => ({ ...s, active: { ...s.active, [s.currentProfileId]: fn(s.active[s.currentProfileId] || {}) } })),
    [],
  );

  const addEvent = useCallback((e: NewEvent) => {
    const id = e.id || uid();
    setState((s) => ({ ...s, events: [...s.events, { ...e, id, profileId: s.currentProfileId } as BabyEvent] }));
    return id;
  }, []);

  const saveEvent = useCallback((ev: BabyEvent) => {
    setState((s) => {
      const exists = s.events.some((x) => x.id === ev.id);
      return { ...s, events: exists ? s.events.map((x) => (x.id === ev.id ? ev : x)) : [...s.events, ev] };
    });
  }, []);

  const deleteEvent = useCallback(
    (id: string) => {
      const removed = stateRef.current.events.find((e) => e.id === id);
      setState((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) }));
      if (removed) showToast('Запись удалена', () => setState((s) => ({ ...s, events: [...s.events, removed] })));
    },
    [showToast],
  );

  // ---- timers ----
  const startNursing = useCallback(
    (side: Side) => {
      const t = Date.now();
      setActive((a) => ({ ...a, nursing: { start: t, segments: [{ side, start: t }] } }));
      setState((s) => ({ ...s, last: { ...s.last, breastSide: side } }));
      vibrate(20);
    },
    [setActive],
  );
  const switchNursing = useCallback(() => {
    setActive((a) => {
      const n = a.nursing;
      if (!n) return a;
      const t = Date.now();
      const segs = n.segments.map((x) => ({ ...x }));
      const cur = segs[segs.length - 1];
      if (cur && !cur.end) cur.end = n.pausedAt || t;
      const nextSide: Side = cur?.side === 'L' ? 'R' : 'L';
      segs.push({ side: nextSide, start: t });
      return { ...a, nursing: { ...n, segments: segs, pausedAt: undefined } };
    });
    vibrate(20);
  }, [setActive]);
  const togglePauseNursing = useCallback(() => {
    setActive((a) => {
      const n = a.nursing;
      if (!n) return a;
      const t = Date.now();
      const segs = n.segments.map((x) => ({ ...x }));
      const cur = segs[segs.length - 1];
      if (n.pausedAt) {
        // продолжить: новый сегмент той же стороны
        segs.push({ side: cur.side, start: t });
        return { ...a, nursing: { ...n, segments: segs, pausedAt: undefined } };
      }
      if (cur && !cur.end) cur.end = t;
      return { ...a, nursing: { ...n, segments: segs, pausedAt: t } };
    });
  }, [setActive]);
  const finishNursing = useCallback(() => {
    const n = active.nursing;
    if (!n) return;
    const t = Date.now();
    const segs = n.segments.map((x) => ({ ...x }));
    const cur = segs[segs.length - 1];
    if (cur && !cur.end) cur.end = n.pausedAt || t;
    const total = segs.reduce((sum, x) => sum + ((x.end || x.start) - x.start), 0);
    setActive((a) => {
      const { nursing: _n, ...rest } = a;
      void _n;
      return rest;
    });
    if (total < 10000) {
      showToast('Слишком короткое кормление — не сохранено');
      return;
    }
    addEvent({ type: 'nursing', start: n.start, end: segs[segs.length - 1].end || t, segments: segs, note: '' });
    showToast('Кормление сохранено · ' + fmtDur(total));
    vibrate(30);
  }, [active.nursing, addEvent, setActive, showToast]);
  const cancelNursing = useCallback(() => {
    setActive((a) => {
      const { nursing: _n, ...rest } = a;
      void _n;
      return rest;
    });
  }, [setActive]);

  const startSleep = useCallback(() => {
    setActive((a) => ({ ...a, sleep: { start: Date.now() } }));
    vibrate(20);
  }, [setActive]);
  const finishSleep = useCallback(() => {
    const sl = active.sleep;
    if (!sl) return;
    const t = Date.now();
    setActive((a) => {
      const { sleep: _s, ...rest } = a;
      void _s;
      return rest;
    });
    if (t - sl.start < 30000) {
      showToast('Слишком короткий сон — не сохранён');
      return;
    }
    addEvent({ type: 'sleep', start: sl.start, end: t, note: '' });
    showToast('Сон сохранён · ' + fmtDur(t - sl.start));
    vibrate(30);
  }, [active.sleep, addEvent, setActive, showToast]);
  const cancelSleep = useCallback(() => {
    setActive((a) => {
      const { sleep: _s, ...rest } = a;
      void _s;
      return rest;
    });
  }, [setActive]);

  const startPumping = useCallback(
    (side: Side | 'both') => {
      setActive((a) => ({ ...a, pumping: { start: Date.now(), side } }));
      vibrate(20);
    },
    [setActive],
  );
  const cancelPumping = useCallback(() => {
    setActive((a) => {
      const { pumping: _p, ...rest } = a;
      void _p;
      return rest;
    });
  }, [setActive]);
  const finishPumping = useCallback(
    (amount: number | '', side: Side | 'both', note: string) => {
      const p = active.pumping;
      if (!p) return;
      addEvent({ type: 'pumping', start: p.start, end: Date.now(), amountMl: amount, side, note });
      if (amount) setState((s) => ({ ...s, last: { ...s.last, pumpAmount: Number(amount) } }));
      cancelPumping();
      showToast('Сцеживание сохранено');
    },
    [active.pumping, addEvent, cancelPumping, showToast],
  );

  const quickDiaper = useCallback(
    (kind: DiaperKind) => {
      const id = addEvent({ type: 'diaper', start: Date.now(), kind, note: '' });
      setState((s) => ({ ...s, last: { ...s.last, diaper: kind } }));
      showToast('Подгузник записан', () => setState((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) })));
      vibrate(20);
    },
    [addEvent, showToast],
  );
  const quickBottle = useCallback(
    (ml: number, milk: MilkType) => {
      const id = addEvent({ type: 'bottle', start: Date.now(), amountMl: ml, milkType: milk, note: '' });
      setState((s) => ({ ...s, last: { ...s.last, bottleAmount: ml } }));
      showToast(`Бутылочка · ${ml} мл`, () => setState((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) })));
      vibrate(20);
    },
    [addEvent, showToast],
  );

  // ---- profiles / settings ----
  const updateProfile = useCallback((id: string, patch: Partial<Profile>) => {
    setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  }, []);
  const addProfile = useCallback(() => {
    const p = defaultProfile();
    p.name = 'Малыш 2';
    p.color = COLORS[(Math.random() * COLORS.length) | 0];
    setState((s) => ({ ...s, profiles: [...s.profiles, p], currentProfileId: p.id }));
    return p.id;
  }, []);
  const deleteProfile = useCallback((id: string) => {
    setState((s) => {
      let profiles = s.profiles.filter((p) => p.id !== id);
      if (!profiles.length) profiles = [defaultProfile()];
      const { [id]: _a, ...active } = s.active;
      void _a;
      return {
        ...s,
        profiles,
        active,
        events: s.events.filter((e) => e.profileId !== id),
        currentProfileId: profiles.find((p) => p.id === s.currentProfileId)?.id || profiles[0].id,
      };
    });
  }, []);
  const switchProfile = useCallback((id: string) => setState((s) => ({ ...s, currentProfileId: id })), []);
  const setSettings = useCallback((patch: Partial<Settings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })), []);
  const setLast = useCallback((patch: Partial<AppState['last']>) => setState((s) => ({ ...s, last: { ...s.last, ...patch } })), []);

  const toggleMilestone = useCallback(
    (id: string) => {
      const cur = state.milestones[pid]?.[id];
      setState((s) => {
        const m = { ...(s.milestones[s.currentProfileId] || {}) };
        if (m[id]) delete m[id];
        else m[id] = Date.now();
        return { ...s, milestones: { ...s.milestones, [s.currentProfileId]: m } };
      });
      return !cur;
    },
    [state.milestones, pid],
  );
  const toggleVaccine = useCallback((id: string) => {
    setState((s) => {
      const m = { ...(s.vaccines[s.currentProfileId] || {}) };
      if (m[id]) delete m[id];
      else m[id] = Date.now();
      return { ...s, vaccines: { ...s.vaccines, [s.currentProfileId]: m } };
    });
  }, []);

  const importData = useCallback((json: unknown) => {
    if (!json || typeof json !== 'object' || Array.isArray(json)) return false;
    const d = json as Partial<AppState>;
    const eventTypes = new Set(['nursing', 'bottle', 'solids', 'sleep', 'diaper', 'pumping', 'temp', 'med', 'growth', 'note']);
    const profileIds = new Set<string>();
    const now = Date.now();
    const validProfiles = Array.isArray(d.profiles) && d.profiles.length > 0 && d.profiles.length <= 20 &&
      d.profiles.every((p) => {
        if (!p || typeof p.id !== 'string' || !p.id.trim() || typeof p.name !== 'string' ||
          p.name.length > 80 || typeof p.birth !== 'string' || typeof p.gender !== 'string' ||
          !['unknown', 'girl', 'boy'].includes(p.gender) || typeof p.color !== 'string' ||
          typeof p.created !== 'number' || !Number.isFinite(p.created)) return false;
        if (profileIds.has(p.id)) return false;
        profileIds.add(p.id);
        return true;
      });
    const eventIds = new Set<string>();
    const validEvents = Array.isArray(d.events) && d.events.length <= 100000 && d.events.every((e) => {
      if (!e || typeof e.id !== 'string' || !e.id.trim() || eventIds.has(e.id) ||
        typeof e.profileId !== 'string' || !profileIds.has(e.profileId) ||
        typeof e.type !== 'string' || !eventTypes.has(e.type) ||
        typeof e.start !== 'number' || !Number.isFinite(e.start) || e.start < 0 || e.start > now + 366 * 86400000) return false;
      if (e.end !== undefined && (typeof e.end !== 'number' || !Number.isFinite(e.end) || e.end < e.start || e.end > now + 366 * 86400000)) return false;
      if (e.note !== undefined && typeof e.note !== 'string') return false;
      eventIds.add(e.id);
      return true;
    });
    if (d.version !== 3 || !validProfiles || !validEvents) return false;
    if (d.currentProfileId !== undefined && !profileIds.has(d.currentProfileId)) return false;
    try {
      const s = normalize(d);
      s.settings.onboarded = true;
      setState(s);
      return true;
    } catch {
      return false;
    }
  }, []);
  const resetAll = useCallback(() => {
    const s = defaultState();
    setState(s);
  }, []);
  const markNotified = useCallback((eventId: string) => {
    setState((s) => ({ ...s, notified: { ...s.notified, [s.currentProfileId]: eventId } }));
  }, []);

  // ---- theme ----
  useEffect(() => {
    const apply = () => {
      const t = state.settings.theme;
      const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121021' : '#7c6cf0');
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.settings.theme]);

  // ---- feed reminder ----
  useEffect(() => {
    const tick = () => {
      if (!state.settings.reminders) return;
      if (active.nursing) return;
      const last = events.find((e) => e.type === 'nursing' || e.type === 'bottle' || e.type === 'solids');
      if (!last) return;
      const due = last.start + state.settings.feedInterval * HOUR;
      if (Date.now() < due) return;
      if (state.notified[pid] === last.id) return;
      const [quietStartH, quietStartM] = (state.settings.quietHoursStart || '22:00').split(':').map(Number);
      const [quietEndH, quietEndM] = (state.settings.quietHoursEnd || '07:00').split(':').map(Number);
      const now = new Date();
      const minute = now.getHours() * 60 + now.getMinutes();
      const quietStart = quietStartH * 60 + quietStartM;
      const quietEnd = quietEndH * 60 + quietEndM;
      const quiet = quietStart !== quietEnd && (quietStart < quietEnd
        ? minute >= quietStart && minute < quietEnd
        : minute >= quietStart || minute < quietEnd);
      if (quiet) return;
      markNotified(last.id);
      showToast('⏰ Пора кормить');
      vibrate([200, 100, 200]);
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          const n = new Notification('Пора кормить 🍼', { body: `Прошло ${fmtDur(Date.now() - last.start)} с последнего кормления`, tag: 'feed-reminder' });
          setTimeout(() => n.close && n.close(), 8000);
        }
      } catch {
        /* noop */
      }
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [state.settings.reminders, state.settings.feedInterval, state.settings.quietHoursStart, state.settings.quietHoursEnd, state.notified, events, active.nursing, pid, markNotified, showToast]);

  // онбординг
  useEffect(() => {
    if (!state.settings.onboarded && !sheet) setSheet({ kind: 'welcome' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settings.onboarded]);

  const value: Ctx = {
    state, profile, events, active, tab, setTab, sheet, openSheet, closeSheet, toast, showToast, dismissToast,
    addEvent, saveEvent, deleteEvent,
    startNursing, switchNursing, togglePauseNursing, finishNursing, cancelNursing,
    startSleep, finishSleep, cancelSleep, startPumping, cancelPumping, finishPumping,
    quickDiaper, quickBottle,
    updateProfile, addProfile, deleteProfile, switchProfile, setSettings, setLast,
    toggleMilestone, toggleVaccine, importData, resetAll, markNotified,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useNow(interval = 1000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setN(Date.now()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return n;
}
