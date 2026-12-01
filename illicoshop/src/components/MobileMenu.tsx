'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Menu déroulant du téléphone (élément <details>, qui fonctionne aussi sans JavaScript).
 * Il se referme dès qu'on touche un lien, qu'on change de page, qu'on touche en dehors ou qu'on appuie sur Échap :
 * l'en-tête reste affiché d'une page à l'autre, le menu ne doit donc pas rester ouvert par-dessus la nouvelle page.
 */
export function MobileMenu({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const close = () => ref.current?.removeAttribute('open');

  useEffect(close, [pathname]);
  useEffect(() => {
    const outside = (e: Event) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  }, []);

  return (
    <details
      ref={ref}
      className={className}
      onClick={(e) => {
        // Un lien du menu a été touché (même celui de la page en cours) : on referme.
        if ((e.target as HTMLElement).closest('a')) close();
      }}
    >
      {children}
    </details>
  );
}
