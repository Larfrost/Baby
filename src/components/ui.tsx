import { useEffect, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

export function SheetHeader({ title, onClose, sub }: { title: ReactNode; onClose?: () => void; sub?: ReactNode }) {
  return (
    <div className="mb-2 flex items-start justify-between gap-3">
      <div>
        <div className="text-[20px] font-extrabold leading-tight">{title}</div>
        {sub && <div className="hint mt-0.5">{sub}</div>}
      </div>
      {onClose && (
        <button className="ghost" onClick={onClose} aria-label="Закрыть">
          ✕
        </button>
      )}
    </div>
  );
}

export function Field({ label, children, first }: { label: string; children: ReactNode; first?: boolean }) {
  return (
    <>
      <label className="f" style={first ? { marginTop: 0 } : undefined}>
        {label}
      </label>
      {children}
    </>
  );
}

export function Stepper({
  value,
  onChange,
  step = 10,
  min = 0,
  unit,
}: {
  value: number | '';
  onChange: (v: number | '') => void;
  step?: number;
  min?: number;
  unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="ghost" onClick={() => onChange(Math.max(min, (Number(value) || 0) - step))}>
        −{step}
      </button>
      <div className="relative flex-1">
        <input
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          className="text-center"
        />
        {unit && <span className="mini pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">{unit}</span>}
      </div>
      <button type="button" className="ghost" onClick={() => onChange((Number(value) || 0) + step)}>
        +{step}
      </button>
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([k, l]) => (
        <button key={k} type="button" className={cn(value === k && 'on')} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Banner({ kind = 'info', icon, children }: { kind?: 'info' | 'warn' | 'ok'; icon?: string; children: ReactNode }) {
  return (
    <div className={cn('banner', kind)}>
      {icon && <span className="text-[20px]">{icon}</span>}
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function Ring({
  progress,
  size = 112,
  stroke = 10,
  color = '#fff',
  track = 'rgba(255,255,255,.25)',
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          style={{ transition: 'stroke-dashoffset .6s' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
