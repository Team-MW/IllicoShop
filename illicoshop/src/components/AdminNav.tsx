'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminNav({ items }: { items: { href: string; label: string; count: number }[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible" aria-label="Navigation de l’espace agence">
      {items.map((n) => {
        const active = n.href === '/admin' ? pathname === '/admin' : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition ${active ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}
          >
            <span className="flex items-center gap-2.5">
              <span className={`size-1.5 rounded-full ${active ? 'bg-lime' : 'bg-transparent'}`} aria-hidden="true" />
              {n.label}
            </span>
            {n.count > 0 && <span className="rounded-full bg-lime px-2 py-0.5 text-xs font-bold text-ink">{n.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function PrintButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primary">
      {children}
    </button>
  );
}
