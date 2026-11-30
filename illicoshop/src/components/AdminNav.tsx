'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function AdminNav({ items }: { items: { href: string; label: string; count: number }[] }) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  // Téléphone : le menu défile horizontalement, on garde la page en cours visible.
  useEffect(() => {
    ref.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);
  return (
    <nav ref={ref} className="flex gap-1 overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] lg:flex-col lg:overflow-visible lg:pb-3 [&::-webkit-scrollbar]:hidden" aria-label="Navigation de l’espace agence">
      {items.map((n) => {
        const active = n.href === '/admin' ? pathname === '/admin' : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-10 shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-sm lg:py-2.5 font-medium whitespace-nowrap transition ${active ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}
          >
            <span className="flex items-center gap-2.5">
              <span className={`size-1.5 rounded-full ${active ? 'bg-lime' : 'hidden bg-transparent lg:block'}`} aria-hidden="true" />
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
