// Генератор успокаивающих звуков на Web Audio API (без внешних файлов)
import { useSyncExternalStore } from 'react';

export type SoundKind = 'white' | 'pink' | 'brown' | 'ocean' | 'rain' | 'fan' | 'heart' | 'music';

export const SOUNDS: { id: SoundKind; label: string; icon: string; desc: string }[] = [
  { id: 'white', label: 'Белый шум', icon: '☁️', desc: 'Классика для засыпания' },
  { id: 'pink', label: 'Розовый шум', icon: '🌸', desc: 'Мягче белого' },
  { id: 'brown', label: 'Коричневый шум', icon: '🌰', desc: 'Низкий и глубокий' },
  { id: 'ocean', label: 'Океан', icon: '🌊', desc: 'Медленные волны' },
  { id: 'rain', label: 'Дождь', icon: '🌧️', desc: 'Лёгкий шелест' },
  { id: 'fan', label: 'Вентилятор', icon: '🌀', desc: 'Ровный гул' },
  { id: 'heart', label: 'Сердцебиение', icon: '💗', desc: 'Как в мамином животике' },
  { id: 'music', label: 'Шкатулка', icon: '🎵', desc: 'Колыбельная «Twinkle»' },
];

interface SoundState {
  playing: SoundKind | null;
  volume: number;
  endAt: number | null;
}

let state: SoundState = { playing: null, volume: 0.5, endAt: null };
const listeners = new Set<() => void>();
function emit(patch: Partial<SoundState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopNodes: (() => void)[] = [];
let timers: number[] = [];
let sleepTimer: number | null = null;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = state.volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext, type: 'white' | 'pink' | 'brown') {
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (type === 'white') d[i] = w * 0.5;
    else if (type === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    } else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // плавное зацикливание
  const fade = 2000;
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    d[i] = d[i] * k + d[len - fade + i] * (1 - k) * 0;
    d[len - 1 - i] *= k;
  }
  return buf;
}

function startNoise(c: AudioContext, type: 'white' | 'pink' | 'brown', filters: BiquadFilterNode[] = [], extraGain = 1) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, type);
  src.loop = true;
  const g = c.createGain();
  g.gain.value = extraGain;
  let node: AudioNode = src;
  filters.forEach((f) => {
    node.connect(f);
    node = f;
  });
  node.connect(g);
  g.connect(master!);
  src.start();
  stopNodes.push(() => {
    try {
      src.stop();
    } catch {
      /* noop */
    }
    g.disconnect();
  });
  return g;
}

function lfo(c: AudioContext, target: AudioParam, freq: number, depth: number) {
  const o = c.createOscillator();
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = depth;
  o.connect(g);
  g.connect(target);
  o.start();
  stopNodes.push(() => {
    try {
      o.stop();
    } catch {
      /* noop */
    }
  });
}

function filt(c: AudioContext, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function thump(c: AudioContext, when: number, freq: number, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, when);
  o.frequency.exponentialRampToValueAtTime(freq * 0.5, when + 0.15);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.22);
  o.connect(g);
  g.connect(master!);
  o.start(when);
  o.stop(when + 0.3);
}

function bell(c: AudioContext, when: number, freq: number, dur = 1.4) {
  [1, 2.01, 3.99].forEach((mult, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    const vol = [0.35, 0.12, 0.04][i];
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, when + dur / (i + 1));
    o.connect(g);
    g.connect(master!);
    o.start(when);
    o.stop(when + dur + 0.1);
  });
}

const N: Record<string, number> = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99, A: 880 };
const TWINKLE = 'CCGGAAG-FFEEDDC-GGFFEED-GGFFEED-CCGGAAG-FFEEDDC-';

function startMusic(c: AudioContext) {
  let i = 0;
  const step = 0.55;
  const tick = () => {
    const ch = TWINKLE[i % TWINKLE.length];
    if (ch !== '-' && N[ch]) bell(c, c.currentTime + 0.05, N[ch]);
    i++;
  };
  tick();
  const id = window.setInterval(tick, step * 1000);
  timers.push(id);
}

function startHeart(c: AudioContext) {
  const beat = () => {
    const t = c.currentTime + 0.02;
    thump(c, t, 70, 0.9);
    thump(c, t + 0.28, 60, 0.6);
  };
  beat();
  const id = window.setInterval(beat, 900);
  timers.push(id);
  // лёгкий низкий фон
  startNoise(c, 'brown', [filt(c, 'lowpass', 200)], 0.25);
}

function cleanup() {
  timers.forEach((t) => clearInterval(t));
  timers = [];
  stopNodes.forEach((s) => s());
  stopNodes = [];
}

export function playSound(kind: SoundKind) {
  const c = getCtx();
  cleanup();
  master!.gain.cancelScheduledValues(c.currentTime);
  master!.gain.setValueAtTime(state.volume, c.currentTime);
  switch (kind) {
    case 'white':
      startNoise(c, 'white', [filt(c, 'lowpass', 9000)], 0.6);
      break;
    case 'pink':
      startNoise(c, 'pink', [], 1);
      break;
    case 'brown':
      startNoise(c, 'brown', [], 0.9);
      break;
    case 'fan':
      startNoise(c, 'brown', [filt(c, 'lowpass', 900)], 1.4);
      break;
    case 'rain':
      startNoise(c, 'pink', [filt(c, 'highpass', 600), filt(c, 'lowpass', 7000)], 1.1);
      break;
    case 'ocean': {
      const g = startNoise(c, 'brown', [filt(c, 'lowpass', 1200)], 0.6);
      lfo(c, g.gain, 0.09, 0.45);
      break;
    }
    case 'heart':
      startHeart(c);
      break;
    case 'music':
      startMusic(c);
      break;
  }
  emit({ playing: kind });
}

export function stopSound(fade = 0.4) {
  if (sleepTimer) {
    clearTimeout(sleepTimer);
    sleepTimer = null;
  }
  if (ctx && master) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + fade);
    window.setTimeout(() => {
      if (!state.playing) cleanup();
    }, fade * 1000 + 50);
  }
  emit({ playing: null, endAt: null });
}

export function setVolume(v: number) {
  if (ctx && master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  emit({ volume: v });
}

export function setSleepTimer(minutes: number | null) {
  if (sleepTimer) {
    clearTimeout(sleepTimer);
    sleepTimer = null;
  }
  if (!minutes) {
    emit({ endAt: null });
    return;
  }
  const ms = minutes * 60000;
  emit({ endAt: Date.now() + ms });
  sleepTimer = window.setTimeout(() => stopSound(8), ms);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
export function useSound() {
  return useSyncExternalStore(subscribe, () => state);
}
