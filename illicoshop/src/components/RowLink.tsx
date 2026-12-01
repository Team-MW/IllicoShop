'use client';

import { useRouter } from 'next/navigation';

/**
 * Ligne de tableau entièrement cliquable : un clic n'importe où ouvre la fiche.
 * Le vrai lien reste dans la première cellule (clavier, lecteurs d'écran, clic droit « ouvrir dans un nouvel onglet ») ;
 * les liens et boutons placés dans la ligne gardent leur propre action, et une sélection de texte n'ouvre rien.
 */
export function RowLink({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <tr
      className={`cursor-pointer transition hover:bg-paper ${className}`}
      onMouseEnter={() => router.prefetch(href)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button, input, select, label')) return;
        if (window.getSelection()?.toString()) return;
        if (e.metaKey || e.ctrlKey) window.open(href, '_blank', 'noopener');
        else router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
