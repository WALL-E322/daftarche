import { type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, forwardRef } from 'react';
import { PARTNER_COLORS } from '../domain/defaults';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'outline'; size?: 'md' | 'sm' | 'lg'; block?: boolean };
export function Button({ variant = 'primary', size = 'md', block, className, ...p }: BtnProps) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-bold transition active:scale-[.98] disabled:opacity-40 disabled:active:scale-100 min-h-11',
        size === 'sm' && 'px-3 py-1.5 text-sm min-h-9', size === 'md' && 'px-4 py-2.5', size === 'lg' && 'px-5 py-3.5 text-lg',
        variant === 'primary' && 'bg-brand text-white hover:bg-brand-dark',
        variant === 'soft' && 'bg-brand-soft text-brand-dark',
        variant === 'ghost' && 'text-brand hover:bg-brand-soft/60',
        variant === 'outline' && 'border-[1.5px] border-line bg-white text-ink',
        variant === 'danger' && 'bg-danger-soft text-danger',
        block && 'w-full', className)}
    />
  );
}

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('rounded-2xl bg-white p-4 shadow-card', className)}>{children}</div>;
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="mb-1.5 mt-4 block text-sm font-medium text-muted">{children}</label>;
}
export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="mt-1.5 text-sm text-danger">{children}</p>;
}
export function Hint({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-[13px] text-muted">{children}</p>;
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input({ invalid, className, ...p }, ref) {
  return <input ref={ref} {...p} className={cx('h-12 w-full rounded-xl border-[1.5px] bg-white px-3.5 outline-none transition placeholder:text-stone-400 focus:border-brand', invalid ? 'border-danger' : 'border-line', className)} />;
});

export function Chips<T extends string>({ options, value, onChange, label }: { options: { id: T; label: ReactNode; disabled?: boolean }[]; value: T | null; onChange: (v: T) => void; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} disabled={o.disabled} onClick={() => onChange(o.id)}
          className={cx('inline-flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[15px] transition',
            value === o.id ? 'border-brand bg-brand-soft font-bold text-brand-dark' : 'border-line bg-white text-ink', o.disabled && 'opacity-40')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-xl bg-stone-200/70 p-1">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)}
          className={cx('min-h-10 flex-1 rounded-lg px-2 text-[15px] transition', value === o.id ? 'bg-white font-bold text-ink shadow-card' : 'text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, color, size = 36 }: { name: string; color: number; size?: number }) {
  return (
    <span aria-hidden className="inline-grid shrink-0 place-items-center rounded-full font-bold text-white" style={{ width: size, height: size, background: PARTNER_COLORS[color % 8], fontSize: size * 0.42 }}>
      {name.trim().slice(0, 1)}
    </span>
  );
}

type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'cheque' | 'brand';
export function Tag({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
      tone === 'neutral' && 'bg-stone-100 text-stone-700', tone === 'success' && 'bg-success-soft text-success', tone === 'danger' && 'bg-danger-soft text-danger',
      tone === 'warning' && 'bg-warning-soft text-warning', tone === 'cheque' && 'bg-cheque-soft text-cheque', tone === 'brand' && 'bg-brand-soft text-brand-dark')}>
      {children}
    </span>
  );
}

export function Alert({ tone, children, icon }: { tone: 'success' | 'danger' | 'warning' | 'info'; children: ReactNode; icon?: ReactNode }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-6',
      tone === 'success' && 'bg-success-soft text-success', tone === 'danger' && 'bg-danger-soft text-danger', tone === 'warning' && 'bg-warning-soft text-warning', tone === 'info' && 'bg-stone-100 text-stone-700')}>
      {icon}<div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand">{icon}</div>
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <p className="mt-1.5 max-w-xs text-[15px] leading-7 text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Ring({ value, size = 56, stroke = 6, tone }: { value: number; size?: number; stroke?: number; tone?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  const color = tone ?? (value > 1 ? 'var(--color-danger)' : value >= 0.9 ? 'var(--color-warning)' : 'var(--color-success)');
  return (
    <svg width={size} height={size} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEE8DF" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
    </svg>
  );
}

export function Bar({ value, tone = 'var(--color-brand)' }: { value: number; tone?: string }) {
  return <div className="h-2 overflow-hidden rounded-full bg-stone-200/70"><div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: tone }} /></div>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-2 mt-6 flex items-center justify-between px-1"><h2 className="text-[15px] font-bold text-stone-700">{children}</h2>{action}</div>;
}
