'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ID_MAX, LICENSE_MAX, PHONE_HINT, cleanName, formatPhone, normalizeDoc } from '@/lib/validation';

// Champs de saisie « intelligents » communs au site et à l'espace agence.
// Chacun fonctionne seul (valeur interne + attribut `name` pour le formulaire) ou piloté (`value` + `onValueChange`).

type Base = {
  id: string;
  name?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (v: string) => void;
  required?: boolean;
  className?: string;
  placeholder?: string;
  'aria-describedby'?: string;
};

function useField(p: Base, clean: (v: string) => string) {
  // Valeur enregistrée affichée telle quelle : seule la saisie est nettoyée (rien n'est réécrit en silence).
  const [inner, setInner] = useState(() => p.defaultValue ?? '');
  const value = p.value ?? inner;
  const set = (raw: string) => {
    const v = clean(raw);
    if (p.value === undefined) setInner(v);
    p.onValueChange?.(v);
  };
  return [value, set] as const;
}

/** Téléphone : chiffres uniquement, 10 au plus (ou format international +33…), groupés par deux pendant la frappe. */
export function PhoneField(p: Base) {
  const [value, set] = useField(p, formatPhone);
  return (
    <input
      id={p.id}
      name={p.name}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      value={value}
      onChange={(e) => set(e.target.value)}
      required={p.required}
      placeholder={p.placeholder ?? '06 12 34 56 78'}
      title={PHONE_HINT}
      maxLength={17}
      aria-describedby={p['aria-describedby']}
      className={p.className ?? 'input'}
    />
  );
}

/** Numéro de permis ou de pièce d'identité : lettres et chiffres en majuscules, longueur bornée. */
export function DocField({ kind, ...p }: Base & { kind: 'license' | 'id' }) {
  const max = kind === 'license' ? LICENSE_MAX : ID_MAX;
  const [value, set] = useField(p, (v) => normalizeDoc(v, max));
  return (
    <input
      id={p.id}
      name={p.name}
      value={value}
      onChange={(e) => set(e.target.value)}
      required={p.required}
      placeholder={p.placeholder ?? (kind === 'license' ? '12AB34567890' : 'Carte d’identité ou passeport')}
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      maxLength={max + 6}
      aria-describedby={p['aria-describedby']}
      className={`${p.className ?? 'input'} uppercase`}
    />
  );
}

/** Nom et prénom : lettres, espaces, apostrophes et traits d'union ; les chiffres sont ignorés. */
export function NameField(p: Base & { autoComplete?: string }) {
  const [value, set] = useField(p, cleanName);
  return (
    <input
      id={p.id}
      name={p.name}
      value={value}
      onChange={(e) => set(e.target.value)}
      required={p.required}
      placeholder={p.placeholder}
      autoComplete={p.autoComplete ?? 'name'}
      autoCapitalize="words"
      maxLength={120}
      className={p.className ?? 'input'}
    />
  );
}

interface Suggestion {
  label: string;
  detail: string;
}

/**
 * Adresse ou commune avec suggestions de la Base Adresse Nationale (Géoplateforme de l'IGN), proches de Toulouse en premier.
 * La saisie libre reste possible : si le service ne répond pas, le champ fonctionne comme un champ normal.
 */
export function PlaceField({ kind, ...p }: Base & { kind: 'address' | 'city' }) {
  // Commune : lettres, espaces, apostrophes et traits d'union uniquement ; adresse : texte libre (300 caractères).
  const [value, set] = useField(p, (v) => (kind === 'city' ? v.replace(/[^\p{L}\p{N}\s'’.\-()]/gu, '').slice(0, 120) : v.slice(0, 300)));
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const picked = useRef(false);

  const search = (q: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 3) {
      setItems([]);
      return;
    }
    timer.current = setTimeout(async () => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      try {
        const url = `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(q.trim())}&limit=5&autocomplete=1&lat=43.6047&lon=1.4442${kind === 'city' ? '&type=municipality' : ''}`;
        const res = await fetch(url, { signal: ctrl.current.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { features?: { properties: { label: string; city?: string; name?: string; postcode?: string; context?: string } }[] };
        const next = (data.features ?? []).map(({ properties: pr }) =>
          kind === 'city' ? { label: pr.city ?? pr.name ?? pr.label, detail: [pr.postcode, pr.context?.split(',').slice(1).join(',').trim()].filter(Boolean).join(' · ') } : { label: pr.label, detail: pr.context ?? '' },
        );
        setItems(next);
        setActive(-1);
        setOpen(next.length > 0);
      } catch {
        /* service indisponible ou requête annulée : saisie libre */
      }
    }, 220);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    ctrl.current?.abort();
  }, []);

  const choose = (s: Suggestion) => {
    picked.current = true;
    set(s.label);
    setOpen(false);
    setItems([]);
  };

  return (
    <div className="relative">
      <input
        id={p.id}
        name={p.name}
        value={value}
        onChange={(e) => {
          picked.current = false;
          set(e.target.value);
          search(e.target.value);
        }}
        onFocus={() => items.length && !picked.current && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!open || !items.length) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => (i + 1) % items.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault();
            choose(items[active]);
          } else if (e.key === 'Escape') setOpen(false);
        }}
        required={p.required}
        placeholder={p.placeholder ?? (kind === 'address' ? 'Commencez à taper : n°, rue, ville' : 'Commencez à taper la ville')}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className={p.className ?? 'input'}
      />
      {open && items.length > 0 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-line bg-white py-1 text-left shadow-lg">
          {items.map((s, i) => (
            <li
              key={`${s.label}-${i}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault(); // garde le focus : le choix est pris avant la fermeture de la liste
                choose(s);
              }}
              className={`cursor-pointer px-3.5 py-2.5 ${i === active ? 'bg-lime/30' : 'hover:bg-paper'}`}
            >
              <span className="block text-sm font-semibold text-ink">{s.label}</span>
              {s.detail && <span className="block text-xs text-muted">{s.detail}</span>}
            </li>
          ))}
          <li className="px-3.5 pt-1 pb-1.5 text-[10px] text-muted" aria-hidden="true">
            Suggestions : Base Adresse Nationale
          </li>
        </ul>
      )}
    </div>
  );
}
