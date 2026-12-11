export type Side = 'L' | 'R';
export type DiaperKind = 'wet' | 'dirty' | 'mixed' | 'dry';
export type MilkType = 'breastmilk' | 'formula' | 'mixed';
export type EventType =
  | 'nursing'
  | 'bottle'
  | 'solids'
  | 'sleep'
  | 'diaper'
  | 'pumping'
  | 'temp'
  | 'med'
  | 'growth'
  | 'note';

export interface Segment {
  side: Side;
  start: number;
  end?: number;
}

export interface BabyEvent {
  id: string;
  profileId: string;
  type: EventType;
  start: number;
  end?: number;
  note?: string;
  segments?: Segment[];
  amountMl?: number | '';
  milkType?: MilkType;
  food?: string;
  allergens?: string[];
  reaction?: 'none' | 'mild' | 'urgent';
  reactionDetails?: string;
  amount?: number | '';
  firstTime?: boolean;
  kind?: DiaperKind;
  side?: Side | 'both';
  valueC?: number;
  name?: string;
  dose?: string;
  weightKg?: number | '';
  heightCm?: number | '';
  headCm?: number | '';
  text?: string;
}

export interface Profile {
  id: string;
  name: string;
  birth: string;
  gender: 'unknown' | 'girl' | 'boy';
  color: string;
  created: number;
}

export interface NursingTimer {
  start: number;
  segments: Segment[];
  pausedAt?: number;
}
export interface SleepTimer {
  start: number;
}
export interface PumpTimer {
  start: number;
  side: Side | 'both';
}
export interface ActiveTimers {
  nursing?: NursingTimer;
  sleep?: SleepTimer;
  pumping?: PumpTimer;
}

export interface Settings {
  theme: 'auto' | 'light' | 'dark';
  feedInterval: number;
  reminders: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  careActivities: string[];
  onboarded: boolean;
}

export interface AppState {
  version: 3;
  profiles: Profile[];
  currentProfileId: string;
  events: BabyEvent[];
  active: Record<string, ActiveTimers>;
  settings: Settings;
  last: {
    bottleAmount: number;
    pumpAmount: number;
    breastSide: Side;
    diaper: DiaperKind;
  };
  notified: Record<string, string>;
  milestones: Record<string, Record<string, number>>;
  vaccines: Record<string, Record<string, number>>;
}

export type Tab = 'home' | 'timeline' | 'stats' | 'grow' | 'more';

export type SheetState =
  | null
  | { kind: 'feed'; mode?: 'nursing' | 'bottle' | 'solids'; food?: string }
  | { kind: 'diaper' }
  | { kind: 'pump' }
  | { kind: 'pumpFinish' }
  | { kind: 'event'; id?: string; type?: EventType }
  | { kind: 'profile'; id?: string }
  | { kind: 'sounds' }
  | { kind: 'welcome' }
  | { kind: 'report' };
