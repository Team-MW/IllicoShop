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

/**
 * Recherche par dates. Formulaire GET classique : les dates voyagent dans l'URL
 * (« debut » et « fin », heure de Paris), donc une recherche se partage et se recharge.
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

  const field = 'min-h-8 bg-transparent text-base font-semibold text-ink focus:outline-none lg:text-sm';
  const cell = 'rounded-xl border border-line bg-white px-3.5 py-2.5 focus-within:border-ink';

  return (
    <div className="text-ink">
      {tabs && (
        <div className={`mb-3 grid gap-1 sm:flex sm:gap-1.5 ${trailers ? 'grid-cols-3' : 'grid-cols-2'}`} role="tablist" aria-label="Type de location">
          {(
            [
              ['utilitaires', 'Utilitaires', 'truck'],
              ['remorques', 'Remorques', 'box'],
              ['chauffeur', 'Chauffeur', 'users'],
            ] as const
          )
            .filter(([id]) => id !== 'remorques' || trailers)
            .map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-2 text-[13px] font-semibold whitespace-nowrap transition sm:gap-2 sm:px-4 sm:text-sm ${tab === id ? 'bg-ink text-white' : 'text-ink/70 hover:bg-ink/5'}`}
            >
              <Icon name={icon} className="hidden size-4 min-[360px]:block" />
              {id === 'chauffeur' ? (
                <>
                  <span className="hidden sm:inline">Avec chauffeur</span>
                  <span className="sm:hidden">{label}</span>
                </>
              ) : (
                label
              )}
            </button>
          ))}
        </div>
      )}

      {tab === 'chauffeur' ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-ink/80">
            Vous ne souhaitez pas conduire ? Décrivez votre trajet : l’agence vous répond avec une proposition. Aucun prix n’est calculé automatiquement.
          </p>
          <Link href="/avec-chauffeur" className="btn btn-dark">
            Faire une demande <Icon name="arrow" className="size-4" />
          </Link>
        </div>
      ) : (
        <form method="get" action={tab === 'remorques' ? '/remorques' : action} className={`grid gap-2.5 ${stacked ? '' : agencyLabel ? 'lg:grid-cols-[1.2fr_1fr_1fr_auto]' : 'lg:grid-cols-[1fr_1fr_auto]'}`}>
          {Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="debut" value={`${sd}T${st}`} />
          <input type="hidden" name="fin" value={`${ed}T${et}`} />
          {agencyLabel && (
            <div className={cell}>
              <span className="label !mb-0.5">Agence de retrait</span>
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Icon name="pin" className="size-4 text-muted" />
                {agencyLabel}
              </span>
            </div>
          )}
          {(
            [
              ['Départ', sd, st, 'sd'],
              ['Retour', ed, et, 'ed'],
            ] as const
          ).map(([label, date, time, key]) => (
            <fieldset key={key} className={cell}>
              <legend className="sr-only">{label}</legend>
              <span className="label !mb-0.5" aria-hidden="true">
                {label}
              </span>
              <div className="flex flex-wrap items-center gap-x-2 min-[360px]:flex-nowrap">
                <input
                  type="date"
                  required
                  aria-label={`Date de ${label.toLowerCase()}`}
                  value={date}
                  min={key === 'sd' ? minDate : sd}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (key === 'sd') {
                      setSd(v);
                      if (v && ed <= v) setEd(nextDay(v));
                    } else setEd(v);
                  }}
                  className={`${field} min-w-36 flex-1 basis-36 min-[360px]:min-w-0`}
                />
                <select aria-label={`Heure de ${label.toLowerCase()}`} value={time} onChange={(e) => (key === 'sd' ? setSt(e.target.value) : setEt(e.target.value))} className={`${field} flex-1 cursor-pointer min-[360px]:flex-none`}>
                  {slots(time).map((s) => (
                    <option key={s} value={s}>
                      {s.replace(':', ' h ')}
                    </option>
                  ))}
                </select>
              </div>
            </fieldset>
          ))}
          <button type="submit" className={stacked ? 'btn btn-outline' : 'btn btn-primary btn-lg'}>
            {submitLabel}
          </button>
        </form>
      )}
    </div>
  );
}
