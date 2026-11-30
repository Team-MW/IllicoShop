import Link from 'next/link';

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7 sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold break-words sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Panel({ title, children, aside, className = '' }: { title?: string; children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-4 sm:p-6 ${className}`}>
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, href, tone = '' }: { label: string; value: React.ReactNode; href?: string; tone?: string }) {
  const body = (
    <div className={`card h-full p-4 transition sm:p-5 ${href ? 'hover:border-ink' : ''} ${tone}`}>
      <p className="text-[11px] font-semibold tracking-wide text-muted uppercase sm:text-xs">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-extrabold sm:mt-2 sm:text-3xl">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Field({ label, name, hint, className = '', ...props }: { label: string; name: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label className="label" htmlFor={props.id ?? name}>
        {label}
      </label>
      <input id={name} name={name} className="input" {...props} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

export function Details({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="rounded-xl border border-line">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 py-3 text-sm font-semibold">{summary}</summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
