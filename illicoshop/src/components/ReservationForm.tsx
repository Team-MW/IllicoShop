'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { createReservationAction } from '@/app/(site)/actions';
import { IDLE } from '@/lib/action';
import { FormMessage, PendingProvider, SubmitButton, useKeepValuesSubmit } from './forms';

const euro = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

export interface OptionChoice {
  id: string;
  label: string;
  mode: 'jour' | 'forfait';
  priceCents: number;
}

export function ReservationForm({
  vehicleId,
  debut,
  fin,
  days,
  pricePerDayCents,
  rentalCents,
  depositLabel,
  options,
  advancePercent,
}: {
  vehicleId: string;
  debut: string;
  fin: string;
  days: number;
  pricePerDayCents: number;
  rentalCents: number;
  depositLabel: string;
  options: OptionChoice[];
  /** null = paiement de la totalité ; sinon pourcentage d'acompte demandé en ligne. */
  advancePercent: number | null;
}) {
  const [state, action, pending] = useActionState(createReservationAction, IDLE);
  const onSubmit = useKeepValuesSubmit(action);
  const [selected, setSelected] = useState<string[]>([]);
  // Clé d'idempotence : un double clic ou un renvoi ne crée pas deux réservations.
  const [idem, setIdem] = useState('');
  useEffect(() => setIdem(crypto.randomUUID()), []);

  const optionTotal = (o: OptionChoice) => (o.mode === 'jour' ? o.priceCents * days : o.priceCents);
  const total = rentalCents + options.filter((o) => selected.includes(o.id)).reduce((s, o) => s + optionTotal(o), 0);
  const payNow = advancePercent === null ? total : Math.min(total, Math.ceil((total * advancePercent) / 100));

  return (
    <form action={action} onSubmit={onSubmit} className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[1.5fr_1fr]">
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <input type="hidden" name="debut" value={debut} />
      <input type="hidden" name="fin" value={fin} />
      <input type="hidden" name="idem" value={idem} />

      <div className="min-w-0 space-y-6">
        {options.length > 0 && (
          <fieldset className="card p-5 sm:p-6">
            <legend className="float-left mb-4 text-lg font-bold">Options</legend>
            <div className="clear-both space-y-2.5">
              {options.map((o) => (
                <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 has-checked:border-ink has-checked:bg-paper">
                  <input
                    type="checkbox"
                    name="options"
                    value={o.id}
                    checked={selected.includes(o.id)}
                    onChange={(e) => setSelected((s) => (e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id)))}
                    className="size-4 accent-ink"
                  />
                  <span className="text-sm font-semibold">{o.label}</span>
                  <span className="ml-auto text-sm text-muted">
                    {euro(o.priceCents)}
                    {o.mode === 'jour' ? ' / jour' : ''}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className="card p-5 sm:p-6">
          <legend className="float-left mb-4 text-lg font-bold">Vos coordonnées</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="name">
                Nom et prénom
              </label>
              <input id="name" name="name" className="input" required minLength={2} maxLength={120} autoComplete="name" />
            </div>
            <div>
              <label className="label" htmlFor="email">
                E-mail
              </label>
              <input id="email" name="email" type="email" className="input" required maxLength={200} autoComplete="email" />
            </div>
            <div>
              <label className="label" htmlFor="phone">
                Téléphone
              </label>
              <input id="phone" name="phone" type="tel" className="input" required maxLength={30} autoComplete="tel" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="license">
                Numéro de permis de conduire
              </label>
              <input id="license" name="license" className="input" required minLength={4} maxLength={40} autoComplete="off" />
              <p className="mt-1.5 text-xs text-muted">Le permis original et une pièce d’identité vous seront demandés à l’agence. Ne nous envoyez aucune photo de carte bancaire.</p>
            </div>
          </div>
        </fieldset>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5 sm:p-6">
          <h2 className="text-lg font-bold">Récapitulatif</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">
                {euro(pricePerDayCents)} × {days} jour{days > 1 ? 's' : ''}
              </dt>
              <dd className="font-semibold">{euro(rentalCents)}</dd>
            </div>
            {options
              .filter((o) => selected.includes(o.id))
              .map((o) => (
                <div key={o.id} className="flex justify-between">
                  <dt className="text-muted">{o.label}</dt>
                  <dd className="font-semibold">{euro(optionTotal(o))}</dd>
                </div>
              ))}
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <dt className="font-bold">Total</dt>
              <dd className="font-display text-3xl font-extrabold" aria-live="polite">
                {euro(total)}
              </dd>
            </div>
            <div className="flex justify-between text-muted">
              <dt>Caution (non débitée, à part)</dt>
              <dd className="font-semibold text-ink">{depositLabel}</dd>
            </div>
          </dl>
          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="terms" required className="mt-0.5 size-5 shrink-0 accent-ink" />
            <span>
              J’accepte les{' '}
              <Link href="/conditions" target="_blank" className="font-semibold underline">
                conditions de location
              </Link>{' '}
              et la{' '}
              <Link href="/confidentialite" target="_blank" className="font-semibold underline">
                politique de confidentialité
              </Link>
              .
            </span>
          </label>
          <div className="mt-5 space-y-2.5">
            <PendingProvider pending={pending}>
              <button type="submit" name="intent" value="pay" disabled={pending} className="btn btn-primary btn-lg w-full whitespace-normal">
                {pending ? 'Un instant…' : `Réserver et payer ${euro(payNow)}`}
              </button>
              <SubmitButton className="btn btn-outline w-full whitespace-normal">Envoyer ma demande, payer plus tard</SubmitButton>
            </PendingProvider>
            <FormMessage state={state} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {advancePercent !== null ? `Acompte de ${advancePercent} % à la réservation, le solde ensuite. ` : ''}
            Le paiement se fait sur une page sécurisée : votre carte n’est jamais communiquée à l’agence. L’agence valide ensuite votre demande ; si elle ne peut pas l’accepter, vous êtes remboursé.
          </p>
        </div>
      </aside>
    </form>
  );
}
