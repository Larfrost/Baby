import { useApp, useNow } from '../lib/store';
import { SOUNDS, playSound, setSleepTimer, setVolume, stopSound, useSound } from '../lib/sounds';
import { Sheet, SheetHeader } from './ui';
import { cn } from '../utils/cn';
import { fmtHMS } from '../lib/time';

export function SoundsSheet() {
  const { closeSheet } = useApp();
  const snd = useSound();
  const now = useNow();
  const timers = [15, 30, 60];
  const activeTimer = snd.endAt ? Math.round((snd.endAt - Date.now()) / 60000) : null;
  void now;
  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="🎧 Звуки для сна" sub="Играют даже при закрытом экране в большинстве браузеров. Звук генерируется на устройстве." onClose={closeSheet} />
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {SOUNDS.map((s) => (
          <button
            key={s.id}
            className={cn('sound-tile', snd.playing === s.id && 'on')}
            onClick={() => (snd.playing === s.id ? stopSound() : playSound(s.id))}
          >
            <span className="ic">{s.icon}</span>
            <span>{s.label}</span>
            <span className="mini !text-[10.5px] leading-tight">{s.desc}</span>
          </button>
        ))}
      </div>

      <div className="title mt-5">Громкость</div>
      <div className="flex items-center gap-3">
        <span>🔈</span>
        <input type="range" min={0.05} max={1} step={0.05} value={snd.volume} onChange={(e) => setVolume(Number(e.target.value))} />
        <span>🔊</span>
      </div>

      <div className="title mt-3">Выключить через</div>
      <div className="chips">
        {timers.map((m) => (
          <button key={m} className={cn('chip', activeTimer !== null && snd.endAt && Math.abs(activeTimer - m) <= 1 && 'on')} onClick={() => setSleepTimer(m)}>
            {m} мин
          </button>
        ))}
        <button className={cn('chip', !snd.endAt && 'on')} onClick={() => setSleepTimer(null)}>
          Не выключать
        </button>
      </div>
      {snd.endAt && snd.playing && <div className="hint mt-2">Выключится через {fmtHMS(snd.endAt - Date.now())}</div>}

      {snd.playing && (
        <button className="danger mt-4 w-full" onClick={() => stopSound()}>
          ■ Остановить
        </button>
      )}
    </Sheet>
  );
}

export function MiniPlayer() {
  const snd = useSound();
  const { openSheet } = useApp();
  useNow(1000);
  if (!snd.playing) return null;
  const s = SOUNDS.find((x) => x.id === snd.playing)!;
  return (
    <div className="mini-player">
      <span className="eq">
        <i />
        <i />
        <i />
      </span>
      <button className="!bg-transparent !p-0" onClick={() => openSheet({ kind: 'sounds' })}>
        {s.icon} {s.label}
        {snd.endAt ? ` · ${fmtHMS(snd.endAt - Date.now())}` : ''}
      </button>
      <button onClick={() => stopSound()}>■ Стоп</button>
    </div>
  );
}
