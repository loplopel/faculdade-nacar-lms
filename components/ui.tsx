import type { LucideIcon } from 'lucide-react';

/* Componentes básicos do padrão visual Faculdade Nacar (v3.0). */

export function PageContainer({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-10">{children}</main>;
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {kicker && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">{kicker}</p>}
        <h1 className="mt-2 text-3xl font-bold text-ink md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6 ${className}`}>{children}</section>;
}

export function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold text-ink">{children}</h2>
      {action}
    </div>
  );
}

const toneClasses = {
  brand: 'bg-brand-soft text-brand',
  accent: 'bg-accent-soft text-accent-ink',
  green: 'bg-green-50 text-green-700',
  red: 'bg-red-50 text-red-700',
  neutral: 'bg-surface-muted text-ink-soft',
} as const;

export type Tone = keyof typeof toneClasses;

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-ink-muted">{label}</p>
        {Icon && (
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${toneClasses[tone]}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-2 text-3xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, tone = 'accent' }: { value: number; tone?: 'accent' | 'brand' | 'green' }) {
  const color = tone === 'brand' ? 'bg-brand' : tone === 'green' ? 'bg-green-600' : 'bg-accent';
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${safe}%` }} />
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface-muted p-8 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Alert({ children, tone = 'red' }: { children: React.ReactNode; tone?: 'red' | 'green' | 'accent' }) {
  const cls =
    tone === 'green'
      ? 'border-green-200 bg-green-50 text-green-800'
      : tone === 'accent'
        ? 'border-accent/40 bg-accent-soft text-accent-ink'
        : 'border-red-200 bg-red-50 text-red-700';
  return (
    <div role="alert" className={`rounded-xl border p-4 text-sm leading-6 ${cls}`}>
      {children}
    </div>
  );
}

export function LinkButton({
  href,
  children,
  variant = 'primary',
}: {
  href: string;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
}) {
  const cls =
    variant === 'primary'
      ? 'bg-brand text-white hover:bg-brand-strong'
      : 'border border-line bg-surface text-brand hover:border-brand';
  return (
    <a href={href} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${cls}`}>
      {children}
    </a>
  );
}

export function LoadingBlock({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl bg-surface-muted" />
      ))}
    </div>
  );
}

export const enrollmentStatusLabel: Record<string, string> = {
  not_started: 'Não iniciado',
  in_progress: 'Em andamento',
  completed: 'Aulas concluídas',
  approved: 'Aprovado',
  failed: 'Reprovado',
};

export const enrollmentStatusTone: Record<string, Tone> = {
  not_started: 'neutral',
  in_progress: 'brand',
  completed: 'accent',
  approved: 'green',
  failed: 'red',
};
