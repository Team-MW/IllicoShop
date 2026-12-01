'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

/**
 * Barre de recherche : la liste se met à jour pendant la frappe (le mot cherché voyage dans l'adresse, paramètre « q »,
 * donc une recherche se partage et survit à un rechargement). Sans JavaScript, la touche Entrée envoie le formulaire.
 */
export function SearchBox({
  placeholder,
  label = 'Recherche',
  className = '',
  dark = false,
  to,
  anchor,
}: {
  placeholder: string;
  label?: string;
  className?: string;
  dark?: boolean;
  /** Page de résultats : la recherche y emmène à la validation (Entrée ou bouton), au lieu de filtrer la page en cours pendant la frappe. */
  to?: string;
  /** Ancre de la zone de résultats (sans JavaScript, la page s'y positionne après l'envoi). */
  anchor?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get('q') ?? '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typed = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  // Navigation arrière / lien de filtre : le champ suit l'adresse, sauf pendant la frappe.
  const current = params.get('q') ?? '';
  useEffect(() => {
    // Tant que le champ a le focus, c'est la frappe qui commande : une mise à jour d'adresse arrivée en retard ne doit pas réécrire le texte.
    if (!typed.current && document.activeElement !== input.current) setValue(current);
  }, [current]);

  const apply = (v: string) => {
    if (to) {
      router.push(`${to}${v.trim() ? `?q=${encodeURIComponent(v.trim())}` : ''}`);
      return;
    }
    const next = new URLSearchParams(params.toString());
    if (v.trim()) next.set('q', v.trim());
    else next.delete('q');
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
    typed.current = false;
  };
  const change = (v: string) => {
    typed.current = true;
    setValue(v);
    if (timer.current) clearTimeout(timer.current);
    if (!to) timer.current = setTimeout(() => apply(v), 250);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  return (
    <form
      method="get"
      action={`${to ?? pathname}${anchor ? `#${anchor}` : ''}`}
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        apply(value);
      }}
    >
      {/* Sans JavaScript : les autres filtres en cours sont conservés. */}
      {(to ? [] : [...params.entries()])
        .filter(([k]) => k !== 'q')
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      <label className="sr-only" htmlFor="recherche">
        {label}
      </label>
      <div className={`flex items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:border-ink ${dark ? 'border-ink/15 bg-white' : 'border-line bg-white'}`}>
        <Icon name="search" className="size-5 shrink-0 text-ink/60" />
        <input
          ref={input}
          id="recherche"
          name="q"
          type="search"
          value={value}
          onChange={(e) => change(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value && !to && (
          <button type="button" onClick={() => change('')} className="flex size-9 shrink-0 items-center justify-center rounded-full text-lg font-bold text-muted hover:bg-paper hover:text-ink" aria-label="Effacer la recherche">
            ×
          </button>
        )}
        {to && (
          <button type="submit" className="btn btn-dark btn-sm -mr-1.5 shrink-0">
            Rechercher
          </button>
        )}
      </div>
    </form>
  );
}
