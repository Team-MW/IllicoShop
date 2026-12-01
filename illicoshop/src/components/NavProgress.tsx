'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

/**
 * Barre de chargement en haut de l'écran : elle apparaît dès qu'on clique sur un lien interne
 * (ou qu'on envoie un formulaire de recherche) et disparaît quand la nouvelle page est affichée.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [loading, setLoading] = useState(false);

  // La page a changé : le chargement est terminé.
  useEffect(() => setLoading(false), [pathname, search]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      setLoading(true);
      clearTimeout(timer);
      timer = setTimeout(() => setLoading(false), 12_000); // filet de sécurité
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // même page (ancre)
      start();
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      if (form?.method?.toLowerCase() === 'get' && !e.defaultPrevented) start();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', onClick);
      document.removeEventListener('submit', onSubmit);
    };
  }, []);

  if (!loading) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-1 overflow-hidden bg-lime/25 print:hidden" role="progressbar" aria-label="Chargement de la page">
      <div className="nav-progress h-full w-1/3 rounded-r-full bg-lime" />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
