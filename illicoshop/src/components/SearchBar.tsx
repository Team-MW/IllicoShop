'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from './Icon';

const SLOTS: string[] = [];
for (let h = 7; h <= 20; h++) for (const m of ['00', '30']) if (!(h === 20 && m === '30')) SLOTS.push(`${String(h).padStart(2, '0')}:${m}`);

function nextDay(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

type Tab = 'utilitaires' | 'remorques' | 'chauffeur';

const TABS = [
  ['utilitaires', 'Utilitaires', 'truck'],
  ['remorques', 'Remorques', 'box'],
  ['chauffeur', 'Avec chauffeur', 'users'],
] as const;

/**
 * Recherche par dates. Formulaire GET classique : les dates voyagent dans l'URL
 * (« debut » et « fin », heure de Paris), donc une recherche se partage et se recharge.
 *
 * Avec `tabs`, le composant dessine lui-même sa carte, surmontée d'onglets attachés.
 * Sans `tabs`, il s'insère dans la carte de la page qui l'utilise.
 */
export function SearchBar({
  debut,
  fin,
  minDate,
  action = '/catalogue',
  tabs = false,
  agencyLabel,
  submitLabel = 'Voir les véhicules',
  hidden = {},
  stacked = false,
  trailers = false,
}: {
  debut: string;
  fin: string;
  minDate: string;
  action?: string;
  tabs?: boolean;
  agencyLabel?: string;
  submitLabel?: string;
  hidden?: Record<string, string>;
  stacked?: boolean;
  /** Affiche l'onglet « Remorques » (uniquement s'il y en a à louer). */
  trailers?: boolean;
}) {
  const [tab, setTab] = useState<Tab>('utilitaires');
  const [sd, setSd] = useState(debut.slice(0, 10));
  const [st, setSt] = useState(debut.slice(11, 16));
  const [ed, setEd] = useState(fin.slice(0, 10));
  const [et, setEt] = useState(fin.slice(11, 16));
  const slots = (current: string) => (SLOTS.includes(current) ? SLOTS : [...SLOTS, current].sort());

  // 16 px sur téléphone et tablette : en dessous, iOS zoome sur le champ à chaque saisie.
  const field = 'block min-h-7 w-full min-w-0 bg-transparent text-base font-semibold text-ink focus:outline-none lg:text-[15px]';
  const cell = 'flex min-w-0 items-center gap-2.5 rounded-lg border border-line bg-white px-3 py-2 transition focus-within:border-ink hover:border-ink/40';
  const caption = 'block text-[11px] leading-tight font-medium text-muted';

  // Une ligne sur ordinateur (lieu, date, heure, date, heure, bouton) ; date + heure côte à côte sur téléphone.
  const layout = stacked
    ? 'grid-cols-[1.45fr_1fr]'
    : agencyLabel
      ? 'grid-cols-[1.45fr_1fr] lg:grid-cols-[1.9fr_1.1fr_0.8fr_1.1fr_0.8fr_auto]'
      : 'grid-cols-[1.45fr_1fr] lg:grid-cols-[1.15fr_0.85fr_1.15fr_0.85fr_auto]';

  const form = (
    <form method="get" action={tab === 'remorques' ? '/remorques' : action} className={`grid gap-2 ${layout}`}>
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input type="hidden" name="debut" value={`${sd}T${st}`} />
      <input type="hidden" name="fin" value={`${ed}T${et}`} />
      {agencyLabel && (
        <div className={`${cell} col-span-2 lg:col-span-1`}>
          <Icon name="pin" className="size-5 text-ink/70" />
          <span className="min-w-0 flex-1">
            <span className={caption}>Lieu de retrait</span>
            <span className="block truncate text-base font-semibold lg:text-[15px]">{agencyLabel}</span>
          </span>
        </div>
      )}
      {(
        [
          ['départ', sd, st, 'sd'],
          ['retour', ed, et, 'ed'],
        ] as const
      ).map(([word, date, time, key]) => (
        <div key={key} className="contents">
          <label className={`${cell} relative`}>
            <Icon name="calendar" className="hidden size-5 text-ink/70 min-[360px]:block" />
            <span className="min-w-0 flex-1">
              <span className={caption}>Date de {word}</span>
              <input
                type="date"
                required
                aria-label={`Date de ${word}`}
                value={date}
                min={key === 'sd' ? minDate : sd}
                onChange={(e) => {
                  const v = e.target.value;
                  if (key === 'sd') {
                    setSd(v);
                    if (v && ed <= v) setEd(nextDay(v));
                  } else setEd(v);
                }}
                className={`${field} date-clean`}
              />
            </span>
          </label>
          <label className={cell}>
            <Icon name="clock" className="hidden size-5 text-ink/70 min-[360px]:block" />
            <span className="min-w-0 flex-1">
              <span className={caption}>Heure</span>
              <select aria-label={`Heure de ${word}`} value={time} onChange={(e) => (key === 'sd' ? setSt(e.target.value) : setEt(e.target.value))} className={`${field} cursor-pointer`}>
                {slots(time).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>
      ))}
      <button type="submit" className={`col-span-2 ${stacked ? 'btn btn-outline' : 'btn btn-primary btn-lg lg:col-span-1 lg:px-6'}`}>
        {submitLabel}
      </button>
    </form>
  );

  if (!tabs) return <div className="text-ink">{form}</div>;

  return (
    <div className="text-ink">
      <div className="flex" role="tablist" aria-label="Type de location">
        {TABS.filter(([id]) => id !== 'remorques' || trailers).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-t-xl px-4 text-sm font-bold whitespace-nowrap transition sm:px-6 sm:text-base ${
              tab === id ? 'bg-white text-ink' : 'bg-ink-soft text-white/80 hover:text-white'
            }`}
          >
            <Icon name={icon} className="hidden size-5 min-[360px]:block" />
            {label}
          </button>
        ))}
      </div>
      <div className="rounded-2xl rounded-tl-none bg-white p-2.5 shadow-[0_18px_40px_-18px_rgb(12_18_34/0.45)] ring-1 ring-ink/5 sm:p-3">
        {tab === 'chauffeur' ? (
          <div className="flex flex-col items-start gap-4 rounded-lg bg-paper p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <p className="text-sm leading-relaxed text-ink/80">Vous ne souhaitez pas conduire ? Décrivez votre trajet : l’agence vous répond avec une proposition. Aucun prix n’est calculé automatiquement.</p>
            <Link href="/avec-chauffeur" className="btn btn-dark shrink-0">
              Faire une demande <Icon name="arrow" className="size-4" />
            </Link>
          </div>
        ) : (
          form
        )}
      </div>
    </div>
  );
}
