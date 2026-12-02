'use client';

import { useEffect, useState } from 'react';
import { createReservationAdminAction } from '@/app/admin/actions';
import { billableDays } from '@/lib/pricing';
import { parseParisInput } from '@/lib/time';
import { DocField, NameField, PhoneField, PlaceField } from './fields';
import { ActionForm, SubmitButton } from './forms';
import { BIRTH_DATE_MIN, LICENSE_DATE_MIN, birthDateMax, licenseDateMax } from '@/lib/validation';

const euro = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
/** « 80 », « 80,50 » → centimes ; champ vide ou invalide → null. */
const toCents = (raw: string) => {
  const s = raw.trim().replace(/\s|€/g, '').replace(',', '.');
  return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : null;
};

export interface AdminVehicleChoice {
  id: string;
  name: string;
  priceCents: number | null;
  depositCents: number | null;
  published: boolean;
}

export interface AdminOptionChoice {
  id: string;
  label: string;
  priceCents: number;
  mode: 'jour' | 'forfait';
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="card p-4 sm:p-6">
      <legend className="float-left mb-1 text-lg font-bold">{title}</legend>
      {hint && <p className="clear-both mb-4 text-xs text-muted">{hint}</p>}
      <div className={`clear-both grid gap-4 sm:grid-cols-2 ${hint ? '' : 'pt-3'}`}>{children}</div>
    </fieldset>
  );
}

function Labeled({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Input({ label, name, hint, className = '', ...props }: { label: string; name: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} className="input" {...props} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Saisie manuelle d'une réservation par l'agence : le prix se calcule en direct pendant la saisie. */
export function AdminReservationForm({ vehicles, options, debut, fin, vehicleId: initialVehicle }: { vehicles: AdminVehicleChoice[]; options: AdminOptionChoice[]; debut: string; fin: string; vehicleId?: string }) {
  const [idem, setIdem] = useState('');
  useEffect(() => setIdem(crypto.randomUUID()), []);

  const [vehicleId, setVehicleId] = useState(initialVehicle ?? vehicles[0]?.id ?? '');
  const [start, setStart] = useState(debut);
  const [end, setEnd] = useState(fin);
  const [selected, setSelected] = useState<string[]>([]);
  const [priceOverride, setPriceOverride] = useState('');
  const [paidMeans, setPaidMeans] = useState('tpe');
  const [paidAmount, setPaidAmount] = useState('');

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const startUtc = parseParisInput(start);
  const endUtc = parseParisInput(end);
  const days = startUtc !== null && endUtc !== null && endUtc > startUtc ? billableDays(startUtc, endUtc) : null;
  const perDay = toCents(priceOverride) ?? vehicle?.priceCents ?? null;
  const optionsTotal = days === null ? 0 : options.filter((o) => selected.includes(o.id)).reduce((sum, o) => sum + (o.mode === 'jour' ? o.priceCents * days : o.priceCents), 0);
  const total = days !== null && perDay !== null ? perDay * days + optionsTotal : null;
  const paid = toCents(paidAmount) ?? 0;

  return (
    <ActionForm action={createReservationAdminAction} className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
      <input type="hidden" name="idem" value={idem} />
      <div className="min-w-0 space-y-5">
        <Section title="Véhicule et dates">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="vehicleId">
              Véhicule
            </label>
            <select id="vehicleId" name="vehicleId" className="input" required value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id} · {v.name} — {v.priceCents === null ? 'tarif à saisir' : `${euro(v.priceCents)}/jour`}
                  {v.published ? '' : ' (non publié sur le site)'}
                </option>
              ))}
            </select>
          </div>
          <Input label="Départ (heure de Paris)" name="debut" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />
          <Input label="Retour" name="fin" type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} />
          <Input
            label="Tarif par jour négocié (€)"
            name="priceOverride"
            inputMode="decimal"
            value={priceOverride}
            onChange={(e) => setPriceOverride(e.target.value)}
            placeholder={vehicle?.priceCents === null || !vehicle ? 'obligatoire pour ce véhicule' : `${euro(vehicle.priceCents)} (tarif habituel)`}
            hint="Facultatif : laissez vide pour appliquer le tarif habituel."
          />
          <Input
            label="Caution (€)"
            name="depositOverride"
            inputMode="decimal"
            placeholder={vehicle?.depositCents === null || !vehicle ? 'à confirmer' : euro(vehicle.depositCents)}
            hint="Facultatif : laissez vide pour garder celle du véhicule."
          />
          {options.length > 0 && (
            <div className="sm:col-span-2">
              <span className="label">Options</span>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {options.map((o) => (
                  <label key={o.id} className="flex min-h-10 items-center gap-2">
                    <input
                      type="checkbox"
                      name="options"
                      value={o.id}
                      checked={selected.includes(o.id)}
                      onChange={(e) => setSelected((s) => (e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id)))}
                      className="size-4 accent-ink"
                    />
                    {o.label} ({euro(o.priceCents)}
                    {o.mode === 'jour' ? '/jour' : ''})
                  </label>
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section title="Client">
          <Labeled label="Nom et prénom" id="name">
            <NameField id="name" name="name" required autoComplete="off" />
          </Labeled>
          <Labeled label="Téléphone" id="phone">
            <PhoneField id="phone" name="phone" required />
          </Labeled>
          <Input label="E-mail" name="email" type="email" required autoComplete="off" />
          <Labeled label="Adresse complète" id="address">
            <PlaceField kind="address" id="address" name="address" />
          </Labeled>
        </Section>

        <Section title="Pièces du conducteur" hint="Facultatif à la saisie : ces informations alimentent le contrat et peuvent être complétées plus tard.">
          <Labeled label="N° de permis" id="license">
            <DocField kind="license" id="license" name="license" />
          </Labeled>
          <Labeled label="N° de pièce d’identité" id="idNumber">
            <DocField kind="id" id="idNumber" name="idNumber" />
          </Labeled>
          <Input label="Permis délivré le" name="licenseDate" type="date" min={LICENSE_DATE_MIN} max={licenseDateMax()} />
          <Labeled label="Permis délivré à" id="licensePlace">
            <PlaceField kind="city" id="licensePlace" name="licensePlace" />
          </Labeled>
          <Input label="Date de naissance" name="birthDate" type="date" min={BIRTH_DATE_MIN} max={birthDateMax()} />
          <Labeled label="Lieu de naissance" id="birthPlace">
            <PlaceField kind="city" id="birthPlace" name="birthPlace" />
          </Labeled>
        </Section>

        <Section title="Encaissement immédiat" hint="Facultatif : enregistre en même temps ce que le client règle tout de suite. Le reste pourra être encaissé depuis la fiche.">
          <Input label="Montant encaissé (€)" name="paidAmount" inputMode="decimal" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} placeholder="0" />
          <div>
            <label className="label" htmlFor="paidMeans">
              Moyen de paiement
            </label>
            <select id="paidMeans" name="paidMeans" className="input" value={paidMeans} onChange={(e) => setPaidMeans(e.target.value)}>
              <option value="tpe">Carte (terminal de l’agence)</option>
              <option value="especes">Espèces</option>
              <option value="cheque">Chèque</option>
              <option value="virement">Virement</option>
            </select>
          </div>
          <Input label={paidMeans === 'tpe' ? 'Référence du ticket' : 'Référence ou remarque'} name="paidRef" required={paidMeans === 'tpe' && paid > 0} autoComplete="off" />
          {paidMeans === 'tpe' && <Input label="4 derniers chiffres de la carte" name="paidLast4" maxLength={4} inputMode="numeric" pattern="\d{4}" hint="Jamais le numéro complet." autoComplete="off" />}
        </Section>

        <Section title="Note interne" hint="Visible uniquement par l’agence.">
          <div className="sm:col-span-2">
            <label className="sr-only" htmlFor="internalNote">
              Note interne
            </label>
            <textarea id="internalNote" name="internalNote" rows={3} maxLength={1000} className="input" placeholder="Ex. client habitué, demande particulière…" />
          </div>
        </Section>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <div className="card p-5 sm:p-6">
          <h2 className="text-lg font-bold">Récapitulatif</h2>
          <dl className="mt-4 space-y-2.5 text-sm" aria-live="polite">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Véhicule</dt>
              <dd className="text-right font-semibold">{vehicle?.name ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Durée</dt>
              <dd className="font-semibold">{days === null ? 'dates à corriger' : `${days} jour${days > 1 ? 's' : ''}`}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Tarif par jour</dt>
              <dd className="font-semibold">{perDay === null ? 'à saisir' : euro(perDay)}</dd>
            </div>
            {optionsTotal > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Options</dt>
                <dd className="font-semibold">{euro(optionsTotal)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
              <dt className="font-bold">Total</dt>
              <dd className="font-display text-3xl font-extrabold">{total === null ? '—' : euro(total)}</dd>
            </div>
            {paid > 0 && total !== null && (
              <>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Encaissé maintenant</dt>
                  <dd className="font-semibold">{euro(paid)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Restera à régler</dt>
                  <dd className={`font-semibold ${paid > total ? 'text-red-700' : ''}`}>{paid > total ? 'montant supérieur au total' : euro(total - paid)}</dd>
                </div>
              </>
            )}
          </dl>
          <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="hidden" name="sendMailShown" value="1" />
            <input type="checkbox" name="sendMail" value="oui" defaultChecked className="mt-0.5 size-4 accent-ink" />
            <span>Envoyer l’e-mail de confirmation au client</span>
          </label>
          <div className="mt-4">
            <SubmitButton className="btn btn-primary btn-lg w-full whitespace-normal">Enregistrer la réservation</SubmitButton>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">La réservation est créée directement « confirmée ». La disponibilité du véhicule est revérifiée à l’enregistrement.</p>
        </div>
      </aside>
    </ActionForm>
  );
}
