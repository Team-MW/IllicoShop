import type { Tone } from '@/lib/format';

const TONES: Record<Tone, string> = {
  neutral: 'bg-ink/5 text-ink/70',
  info: 'bg-sky-100 text-sky-900',
  success: 'bg-emerald-100 text-emerald-900',
  warning: 'bg-amber-100 text-amber-900',
  danger: 'bg-red-100 text-red-800',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

/** Affiche une valeur, ou « à confirmer » si l'agence ne l'a pas encore renseignée. */
export function OrConfirm({ value, suffix = '' }: { value: string | number | null | undefined; suffix?: string }) {
  if (value === null || value === undefined || value === '') return <span className="text-muted italic">à confirmer</span>;
  return (
    <>
      {value}
      {suffix}
    </>
  );
}
