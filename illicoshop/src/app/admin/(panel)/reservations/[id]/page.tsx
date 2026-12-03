import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/Badge';
import { Details, Empty, Field, PageHeader, Panel } from '@/components/admin';
import { CopyButton } from '@/components/CopyButton';
import { lateInfo, punctuality } from '@/lib/lateness';
import { DocField, NameField, PhoneField, PlaceField } from '@/components/fields';
import { BIRTH_DATE_MIN, LICENSE_DATE_MIN, birthDateMax, licenseDateMax } from '@/lib/validation';
import { ActionForm, SubmitButton } from '@/components/forms';
import * as A from '../../../actions';
import { requireUser, roleAtLeast } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { getStore } from '@/lib/db';
import { computeTotals, currentDeposit, departureBlockers, depositView, depositWindowOpensAt, isDepositActive } from '@/lib/finance';
import { DEPOSIT_LABEL, DEPOSIT_TONE, METHOD_LABEL, PAYMENT_STATUS_LABEL, STATUS_LABEL, STATUS_TONE, euro, euroOr, eurosInput } from '@/lib/format';
import { DOCUMENT_KINDS, allowedTransitions, cleanupExpired, extensionPreview, vehicleStillOut } from '@/lib/services';
import { fmtDateTime, fmtShortDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Réservation' };

const Id = ({ id }: { id: string }) => <input type="hidden" name="id" value={id} />;
const TRANSITION_LABEL: Record<string, [string, string]> = {
  attente_validation: ['Accepter sans paiement en ligne', 'btn btn-outline btn-sm'],
  confirmee: ['Valider', 'btn btn-primary btn-sm'],
  refusee: ['Refuser', 'btn btn-danger btn-sm'],
  annulee: ['Annuler', 'btn btn-danger btn-sm'],
};

function LabeledField({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

export default async function ReservationDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser('agent');
  const { id } = await params;
  const warning = (await searchParams).avertissement;
  await cleanupExpired();
  let db = await getStore().read();
  let res = db.reservations.find((r) => r.id === id);
  if (!res) {
    db = await getStore().read({ fresh: true });
    res = db.reservations.find((r) => r.id === id);
  }
  if (!res) notFound();
  const now = Date.now();
  const canManage = roleAtLeast(user.role, 'responsable');
  const t = computeTotals(res, db.payments);
  const records = db.payments.filter((p) => p.reservationId === res.id).sort((a, b) => a.createdAt - b.createdAt);
  const deposits = db.deposits.filter((d) => d.reservationId === res.id).sort((a, b) => a.createdAt - b.createdAt);
  const dep = currentDeposit(res, db.deposits);
  const view = depositView(dep, now);
  const stillOut = res.status === 'confirmee' ? vehicleStillOut(db, res) : null;
  const late = lateInfo(res, Date.now());
  const lastMail = [...(res.mails ?? [])].reverse().find((m) => m.kind === 'confirmation') ?? null;
  const blockers = [...departureBlockers(res, db.payments, db.deposits, now), ...(stillOut ? [`Le véhicule n’est pas encore rentré (location ${stillOut.number} en cours).`] : [])];
  const alerts = db.alerts.filter((a) => a.reservationId === res.id && !a.resolvedAt);
  const open = ['attente_validation', 'confirmee'].includes(res.status);
  const trackUrl = `${getConfig().publicUrl}/suivi?token=${res.token}`;
  const refundable = records.filter((p) => p.kind === 'payment' && p.status === 'succeeded');
  const docs = res.documents ?? [];
  const extension = extensionPreview(db, res);
  const km = res.departure && res.return ? res.return.km - res.departure.km : null;
  const extraKm = km !== null && res.quote.includedKm !== null ? Math.max(0, km - res.quote.includedKm) : null;

  return (
    <>
      <PageHeader
        title={res.number}
        subtitle={
          <>
            {res.vehicleName} ({res.vehicleId}) · {fmtDateTime(res.startUtc)} → {fmtDateTime(res.endUtc)}
          </>
        }
      >
        <CopyButton text={res.number} label="Copier le numéro" />
        <Badge tone={STATUS_TONE[res.status]}>{STATUS_LABEL[res.status]}</Badge>
      </PageHeader>

      {late && (
        <div role="alert" className="mb-4 rounded-2xl border-2 border-red-300 bg-red-50 px-5 py-4 text-red-900">
          <p className="text-lg font-extrabold">Retour en retard de {late.label}</p>
          <p className="mt-1 text-sm">
            Retour prévu le {fmtDateTime(res.endUtc)}.{' '}
            {late.days > 0
              ? `Si le véhicule est rendu maintenant : ${late.days} jour${late.days > 1 ? 's' : ''} de retard, soit ${euro(late.feeCents)} au tarif du contrat (proposé au décompte du retour).`
              : late.inGrace
                ? 'Encore dans la marge d’une heure : rien n’est facturé pour l’instant.'
                : 'La journée entamée est déjà payée : rien de plus à facturer pour l’instant.'}
          </p>
          <a href={`tel:${res.customer.phone.replace(/[^+\d]/g, '')}`} className="mt-3 inline-flex rounded-lg bg-red-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-red-700">
            Appeler {res.customer.name} · {res.customer.phone}
          </a>
        </div>
      )}
      {/* Action du moment, en premier : le vendeur ouvre la réservation et lance le départ ou le retour d'un geste. */}
      {(((res.status === 'confirmee' || res.status === 'attente_validation') && !res.departure) || (res.status === 'en_cours' && !res.return)) && (
        <Link
          href={`/admin/reservations/${res.id}/${res.status === 'en_cours' ? 'retour' : 'depart'}`}
          className="mb-4 flex items-center justify-between gap-4 rounded-2xl bg-ink px-5 py-4 text-white transition hover:bg-ink-soft sm:px-6"
        >
          <span className="min-w-0">
            <span className="block font-display text-xl font-extrabold sm:text-2xl">{res.status === 'en_cours' ? 'Démarrer le retour' : 'Démarrer le départ'}</span>
            <span className="block text-sm text-white/70">
              {res.status === 'en_cours' ? 'Kilométrage, carburant, tour du véhicule, décompte, signatures.' : `${res.status === 'attente_validation' ? 'Validation, p' : 'P'}aiement, caution, papiers, kilométrage, tour du véhicule, signatures : tout se fait étape par étape.`}
            </span>
          </span>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-lime text-2xl font-bold text-ink" aria-hidden="true">
            →
          </span>
        </Link>
      )}

      {warning && (
        <p role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-950">
          {warning.slice(0, 300)}
        </p>
      )}
      {res.internalNote && (
        <p className="mb-4 rounded-2xl border border-line bg-white px-5 py-4 text-sm">
          <strong>Note interne :</strong> {res.internalNote}
        </p>
      )}
      {alerts.map((a) => (
        <div key={a.id} className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-900">
          {a.message}
          {canManage && (
            <ActionForm action={A.resolveAlertAction} className="flex items-center gap-3">
              <input type="hidden" name="alertId" value={a.id} />
              <SubmitButton className="btn btn-outline btn-sm">Marquer comme traitée</SubmitButton>
            </ActionForm>
          )}
        </div>
      ))}

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Panel title="Client et dossier">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm [&>dd]:min-w-0 [&>dd]:break-words">
            <dt className="text-muted">Nom</dt>
            <dd className="font-semibold">{res.customer.name}</dd>
            <dt className="text-muted">E-mail</dt>
            <dd>{res.customer.email}</dd>
            <dt className="text-muted">Téléphone</dt>
            <dd>{res.customer.phone}</dd>
            <dt className="text-muted">Permis</dt>
            <dd>{res.customer.licenseNumber || <span className="text-muted italic">non renseigné</span>}</dd>
            <dt className="text-muted">Adresse</dt>
            <dd>{res.customer.address || <span className="text-muted italic">à compléter</span>}</dd>
            <dt className="text-muted">Origine</dt>
            <dd>
              {res.source === 'agence' ? 'Créée par l’agence' : 'Site web'} · {fmtShortDateTime(res.createdAt)}
            </dd>
          </dl>
          <div className="mt-4">
            <Details summary="Compléter la fiche client (pour le contrat)">
              <ActionForm action={A.updateCustomerAction} className="grid gap-3 sm:grid-cols-2">
                <Id id={res.id} />
                <fieldset disabled={res.status === 'cloturee'} className="contents">
                  <LabeledField label="Nom et prénom" id="c-name">
                    <NameField id="c-name" name="name" defaultValue={res.customer.name} required />
                  </LabeledField>
                  <LabeledField label="Téléphone" id="c-phone">
                    <PhoneField id="c-phone" name="phone" defaultValue={res.customer.phone} required />
                  </LabeledField>
                  <Field label="E-mail" name="email" type="email" defaultValue={res.customer.email} required />
                  <LabeledField label="Adresse complète" id="c-address">
                    <PlaceField kind="address" id="c-address" name="address" defaultValue={res.customer.address ?? ''} />
                  </LabeledField>
                  <Field label="Date de naissance" name="birthDate" type="date" min={BIRTH_DATE_MIN} max={birthDateMax()} defaultValue={res.customer.birthDate ?? ''} />
                  <LabeledField label="Lieu de naissance" id="c-birthPlace">
                    <PlaceField kind="city" id="c-birthPlace" name="birthPlace" defaultValue={res.customer.birthPlace ?? ''} />
                  </LabeledField>
                  <LabeledField label="N° de permis" id="c-license">
                    <DocField kind="license" id="c-license" name="licenseNumber" defaultValue={res.customer.licenseNumber} />
                  </LabeledField>
                  <LabeledField label="N° de pièce d’identité" id="c-idNumber">
                    <DocField kind="id" id="c-idNumber" name="idNumber" defaultValue={res.customer.idNumber ?? ''} />
                  </LabeledField>
                  <Field label="Permis délivré le" name="licenseDate" type="date" min={LICENSE_DATE_MIN} max={licenseDateMax()} defaultValue={res.customer.licenseDate ?? ''} />
                  <LabeledField label="Permis délivré à" id="c-licensePlace">
                    <PlaceField kind="city" id="c-licensePlace" name="licensePlace" defaultValue={res.customer.licensePlace ?? ''} />
                  </LabeledField>
                </fieldset>
                <div className="sm:col-span-2">
                  <SubmitButton className="btn btn-dark btn-sm">Enregistrer la fiche</SubmitButton>
                </div>
              </ActionForm>
            </Details>
          </div>
          <div className="mt-4">
            <span className="label">Lien de suivi du client (secret : à transmettre uniquement au client)</span>
            <input readOnly value={trackUrl} className="input font-mono lg:text-xs" aria-label="Lien de suivi" />
          </div>
          {allowedTransitions(res.status).length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <span className="label">Décision</span>
              <div className="flex flex-wrap gap-2">
                {allowedTransitions(res.status).map((to) => (
                  <ActionForm key={to} action={A.setStatusAction} className="space-y-2">
                    <Id id={res.id} />
                    <input type="hidden" name="to" value={to} />
                    <SubmitButton className={TRANSITION_LABEL[to][1]} confirm={to === 'confirmee' ? undefined : to === 'attente_validation' ? 'Accepter cette demande sans attendre le paiement en ligne ? Le règlement devra être fait à l’agence.' : `${TRANSITION_LABEL[to][0]} cette réservation ?`}>
                      {TRANSITION_LABEL[to][0]}
                    </SubmitButton>
                  </ActionForm>
                ))}
              </div>
            </div>
          )}
          {lastMail && (
            <div className="mt-5 border-t border-line pt-4">
              <span className="label">E-mail de confirmation</span>
              <p className={`text-sm ${lastMail.ok ? '' : 'font-semibold text-red-700'}`}>
                {lastMail.ok ? `Envoyé le ${fmtShortDateTime(lastMail.at)} à ${lastMail.to}.` : `Échec le ${fmtShortDateTime(lastMail.at)} : ${lastMail.error}.`}
              </p>
            </div>
          )}
          {['confirmee', 'en_cours', 'terminee'].includes(res.status) && (
            <ActionForm action={A.resendConfirmationAction} className={`space-y-2 ${lastMail ? 'mt-2' : 'mt-5 border-t border-line pt-4'}`}>
              {!lastMail && <span className="label">E-mail de confirmation</span>}
              <Id id={res.id} />
              <SubmitButton className="btn btn-outline btn-sm">{lastMail ? 'Renvoyer l’e-mail' : `Envoyer l’e-mail de confirmation à ${res.customer.email}`}</SubmitButton>
            </ActionForm>
          )}
        </Panel>

        <Panel title="Paiement" aside={t.dueCents > 0 ? <Badge tone="warning">Reste {euro(t.dueCents)}</Badge> : <Badge tone="success">Soldé</Badge>}>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              ['Total', t.totalCents],
              ['Payé brut', t.paidGrossCents],
              ['Remboursé', t.refundedCents],
              ['Reste dû', t.dueCents],
            ].map(([label, v]) => (
              <div key={label} className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="font-display text-lg font-extrabold">{euro(v as number)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted">
            {euro(res.quote.pricePerDayCents)} × {res.quote.days} j{res.quote.lines.map((l) => ` + ${l.label} ${euro(l.totalCents)}`)} · prix figés à la réservation. Paiement en ligne : via le lien de suivi du client.
          </p>
          {records.length > 0 && (
            <ul className="mt-4 divide-y divide-line text-sm">
              {records.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-semibold">
                      {p.kind === 'refund' ? '− ' : ''}
                      {euro(p.amountCents)}
                    </span>{' '}
                    · {p.kind === 'refund' ? 'Remboursement' : 'Paiement'} · {METHOD_LABEL[p.method]}
                    <span className="block text-xs text-muted">
                      {fmtShortDateTime(p.createdAt)} · {PAYMENT_STATUS_LABEL[p.status]}
                      {p.tpeRef && ` · ticket ${p.tpeRef}`}
                      {p.last4 && ` · carte •••• ${p.last4}`}
                      {p.note && ` · ${p.note}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {extension && (
            <div className="mt-4 rounded-xl border border-line p-4">
              <p className="text-sm font-bold">Prolonger la location</p>
              {extension.available ? (
                <ActionForm action={A.extendReservationAction} className="mt-3 flex flex-wrap items-end gap-3">
                  <Id id={res.id} />
                  <div>
                    <label className="label" htmlFor="days">
                      Jours à ajouter
                    </label>
                    <select id="days" name="days" defaultValue="1" className="input w-auto">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <option key={n} value={n}>
                          {n} jour{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <SubmitButton className="btn btn-dark btn-sm mb-1" confirm="Prolonger cette location ? Le prix sera augmenté au tarif figé de la réservation.">
                    Ajouter
                  </SubmitButton>
                  <p className="basis-full text-xs text-muted">
                    Un jour de plus : +{euro(extension.extraCents)}, retour reporté au {fmtDateTime(extension.newEndUtc)}. Le supplément se règle ensuite au TPE ci-dessous, ou en ligne par le client depuis son lien de suivi.
                  </p>
                </ActionForm>
              ) : (
                <p className="mt-2 text-sm text-muted">Prolongation impossible : le véhicule est réservé ou bloqué juste après.</p>
              )}
            </div>
          )}
          <div className="mt-4 space-y-2">
            {t.dueCents > 0 && !['refusee', 'annulee', 'cloturee'].includes(res.status) && (
              <Details summary="Enregistrer un paiement TPE (terminal de l’agence)">
                <ActionForm action={A.tpePaymentAction} className="grid gap-3 sm:grid-cols-3" resetOnSuccess>
                  <Id id={res.id} />
                  <Field label="Montant (€)" name="amount" defaultValue={eurosInput(t.dueCents)} required inputMode="decimal" />
                  <Field label="Référence du ticket" name="tpeRef" required />
                  <Field label="4 derniers chiffres" name="last4" maxLength={4} inputMode="numeric" pattern="\d{4}" hint="Jamais le numéro complet." />
                  <div className="sm:col-span-3">
                    <SubmitButton className="btn btn-dark btn-sm">Enregistrer le paiement</SubmitButton>
                  </div>
                </ActionForm>
              </Details>
            )}
            {t.dueCents > 0 && !['refusee', 'annulee', 'cloturee'].includes(res.status) && (
              <Details summary="Enregistrer un paiement en espèces, chèque ou virement">
                <ActionForm action={A.manualPaymentAction} className="grid gap-3 sm:grid-cols-3" resetOnSuccess>
                  <Id id={res.id} />
                  <Field label="Montant (€)" name="amount" id="manual-amount" defaultValue={eurosInput(t.dueCents)} required inputMode="decimal" />
                  <div>
                    <label className="label" htmlFor="means">
                      Moyen
                    </label>
                    <select id="means" name="means" className="input">
                      <option value="especes">Espèces</option>
                      <option value="cheque">Chèque</option>
                      <option value="virement">Virement</option>
                    </select>
                  </div>
                  <Field label="Référence ou remarque" name="note" id="manual-note" />
                  <div className="sm:col-span-3">
                    <SubmitButton className="btn btn-dark btn-sm">Enregistrer le paiement</SubmitButton>
                  </div>
                </ActionForm>
              </Details>
            )}
            {canManage && refundable.length > 0 && (
              <Details summary="Rembourser (total ou partiel)">
                <ActionForm action={A.refundAction} className="grid gap-3 sm:grid-cols-2" resetOnSuccess>
                  <Id id={res.id} />
                  <div>
                    <label className="label" htmlFor="paymentId">
                      Paiement concerné
                    </label>
                    <select id="paymentId" name="paymentId" className="input">
                      {refundable.map((p) => (
                        <option key={p.id} value={p.id}>
                          {euro(p.amountCents)} · {METHOD_LABEL[p.method]} · {fmtShortDateTime(p.createdAt)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field label="Montant à rembourser (€)" name="amount" required inputMode="decimal" />
                  <Field label="Motif / moyen" name="note" className="sm:col-span-2" hint="Paiement en ligne : remboursé via le prestataire. Paiement TPE : à effectuer sur le terminal, puis noté ici (obligatoire)." />
                  <div className="sm:col-span-2">
                    <SubmitButton className="btn btn-danger btn-sm" confirm="Confirmer ce remboursement ?">
                      Rembourser
                    </SubmitButton>
                  </div>
                </ActionForm>
              </Details>
            )}
          </div>
        </Panel>

        <Panel title="Caution" aside={<Badge tone={DEPOSIT_TONE[view]}>{DEPOSIT_LABEL[view]}</Badge>}>
          <p className="text-sm">
            Montant prévu : <strong>{euroOr(res.depositCents)}</strong>
            {dep && (
              <>
                {' '}
                · dernière empreinte : {euro(dep.amountCents)} ({METHOD_LABEL[dep.method]})
              </>
            )}
          </p>
          {dep?.expiresAt && (view === 'authorized' || view === 'expired') && (
            <p className={`mt-1 text-sm ${view === 'expired' ? 'font-semibold text-red-700' : 'text-muted'}`}>
              {view === 'expired' ? 'Expirée depuis le' : 'Valable jusqu’au'} {fmtDateTime(dep.expiresAt)}
            </p>
          )}
          {view === 'captured' && dep && (
            <p className="mt-1 text-sm">
              Encaissé : <strong>{euro(dep.capturedCents)}</strong> — {dep.note}
            </p>
          )}
          {(view === 'requested' || view === 'pending') && now < depositWindowOpensAt(res, db.settings) && (
            <p className="mt-1 text-sm text-muted">Le client pourra déposer l’empreinte en ligne à partir du {fmtDateTime(depositWindowOpensAt(res, db.settings))}.</p>
          )}
          <p className="mt-2 text-xs text-muted">Une caution n’est jamais comptée dans le chiffre d’affaires. L’empreinte bloque la somme sans la prélever.</p>
          {deposits.length > 1 && (
            <p className="mt-2 text-xs text-muted">Historique : {deposits.map((d) => `${euro(d.amountCents)} ${DEPOSIT_LABEL[d.status].toLowerCase()}`).join(' · ')}</p>
          )}
          <div className="mt-4 space-y-2">
            {open && !isDepositActive(view) && (
              <Details summary="Demander une empreinte en ligne">
                <ActionForm action={A.requestDepositAction} className="grid gap-3 sm:grid-cols-2">
                  <Id id={res.id} />
                  <Field label="Montant de la caution (€)" name="amount" defaultValue={eurosInput(res.depositCents)} required={res.depositCents === null} inputMode="decimal" hint={res.depositCents === null ? 'Montant inconnu : à renseigner.' : undefined} />
                  <div className="sm:col-span-2">
                    <SubmitButton className="btn btn-dark btn-sm">Demander l’empreinte</SubmitButton>
                  </div>
                </ActionForm>
              </Details>
            )}
            {open && view !== 'authorized' && (
              <Details summary="Caution prise au TPE">
                <ActionForm action={A.tpeDepositAction} className="grid gap-3 sm:grid-cols-3">
                  <Id id={res.id} />
                  <Field label="Montant (€)" name="amount" defaultValue={eurosInput(res.depositCents)} required={res.depositCents === null} inputMode="decimal" />
                  <Field label="Référence du ticket" name="tpeRef" required />
                  <Field label="4 derniers chiffres" name="last4" maxLength={4} inputMode="numeric" pattern="\d{4}" />
                  <div className="sm:col-span-3">
                    <SubmitButton className="btn btn-dark btn-sm">Enregistrer la caution</SubmitButton>
                  </div>
                </ActionForm>
              </Details>
            )}
            {canManage && view === 'authorized' && dep && (
              <Details summary="Encaisser (dommage constaté)">
                <ActionForm action={A.captureDepositAction} className="grid gap-3 sm:grid-cols-2">
                  <Id id={res.id} />
                  <Field label={`Montant à encaisser (max. ${euro(dep.amountCents)})`} name="amount" required inputMode="decimal" />
                  <Field label="Motif" name="note" required />
                  <div className="sm:col-span-2">
                    <SubmitButton className="btn btn-danger btn-sm" confirm="Encaisser la caution ? Le reste de l’empreinte sera libéré.">
                      Encaisser
                    </SubmitButton>
                  </div>
                </ActionForm>
              </Details>
            )}
            {dep && ['requested', 'pending', 'authorized'].includes(dep.status) && (
              <ActionForm action={A.releaseDepositAction} className="space-y-2">
                <Id id={res.id} />
                <SubmitButton className="btn btn-outline btn-sm" confirm={dep.status === 'authorized' ? 'Libérer l’empreinte de caution ?' : 'Annuler la demande de caution ?'}>
                  {dep.status === 'authorized' ? 'Libérer l’empreinte' : 'Annuler la demande'}
                </SubmitButton>
              </ActionForm>
            )}
          </div>
        </Panel>

        <Panel title="Remise et retour">
          <ActionForm action={A.dossierAction} className="space-y-3">
            <Id id={res.id} />
            <span className="label">Contrôle du dossier</span>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="licenseChecked" defaultChecked={res.dossier.licenseChecked} disabled={!open} className="size-4 accent-ink" /> Permis de conduire original vérifié
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="idChecked" defaultChecked={res.dossier.idChecked} disabled={!open} className="size-4 accent-ink" /> Pièce d’identité vérifiée
            </label>
            {res.dossier.verifiedAt && (
              <p className="text-xs text-muted">
                Dossier vérifié le {fmtShortDateTime(res.dossier.verifiedAt)} par {res.dossier.verifiedBy}
              </p>
            )}
            {open && <SubmitButton className="btn btn-outline btn-sm">Enregistrer le contrôle</SubmitButton>}
          </ActionForm>

          <div className="mt-5 border-t border-line pt-4">
            <span className="label">Contrat de location</span>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/admin/reservations/${res.id}/contrat`} className="btn btn-outline btn-sm">
                Ouvrir / imprimer le contrat
              </Link>
              {res.contract?.signedAt ? <Badge tone="success">Signé</Badge> : <Badge tone="warning">Non signé</Badge>}
              {open && (
                <ActionForm action={A.contractSignedAction} className="flex items-center gap-2">
                  <Id id={res.id} />
                  <input type="hidden" name="signed" value={res.contract?.signedAt ? '0' : '1'} />
                  <SubmitButton className="btn btn-dark btn-sm" confirm={res.contract?.signedAt ? 'Annuler la signature enregistrée ?' : undefined}>
                    {res.contract?.signedAt ? 'Annuler la signature' : 'Contrat signé par le client'}
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
            {res.contract?.signedAt && (
              <p className="mt-1.5 text-xs text-muted">
                Signature enregistrée le {fmtShortDateTime(res.contract.signedAt)} par {res.contract.signedBy}
              </p>
            )}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <span className="label">Départ</span>
            {res.departure ? (
              <p className="text-sm">
                {fmtShortDateTime(res.departure.atUtc)} · {res.departure.km} km · carburant : {res.departure.fuel} <span className="text-muted">({res.departure.by})</span>
              </p>
            ) : res.status === 'confirmee' ? (
              <>
              <Link href={`/admin/reservations/${res.id}/depart`} className="btn btn-primary btn-lg mb-3 w-full sm:w-auto">
                Faire le départ étape par étape
              </Link>
              <p className="mb-3 text-xs text-muted">Sur téléphone, à côté du véhicule : papiers, kilométrage, carburant, état, photos et signatures.</p>
              {blockers.length ? (
                <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900">
                  <p className="font-semibold">Départ bloqué :</p>
                  <ul className="mt-1 list-disc pl-5">
                    {blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <ActionForm action={A.departureAction} className="grid gap-3 sm:grid-cols-2">
                  <Id id={res.id} />
                  <Field label="Kilométrage au départ" name="km" required inputMode="numeric" />
                  <Field label="Carburant" name="fuel" required placeholder="ex. plein, 3/4" />
                  <div className="sm:col-span-2">
                    <SubmitButton className="btn btn-primary btn-sm">Remettre les clés</SubmitButton>
                  </div>
                </ActionForm>
              )}
              </>
            ) : (
              res.status === 'attente_validation' ? (
                <Link href={`/admin/reservations/${res.id}/depart`} className="btn btn-primary btn-lg w-full sm:w-auto">
                  Démarrer le départ (validation comprise)
                </Link>
              ) : (
                <Empty>{res.status === 'attente_paiement' ? 'En attente du paiement du client.' : 'Sans objet.'}</Empty>
              )
            )}
          </div>

          {(res.status === 'en_cours' || res.return) && (
            <div className="mt-5 border-t border-line pt-4">
              <span className="label">Retour</span>
              {res.return ? (
                <p className="text-sm">
                  {punctuality(res.return).known && (
                    <span className={`mb-1.5 block font-semibold ${punctuality(res.return).late ? 'text-red-700' : 'text-emerald-700'}`}>
                      {punctuality(res.return).late
                        ? `${punctuality(res.return).text} (prévu le ${fmtShortDateTime(res.endUtc)})${res.return.lateDaysCharged ? ` · ${res.return.lateDaysCharged} jour${res.return.lateDaysCharged > 1 ? 's' : ''} de retard facturé${res.return.lateDaysCharged > 1 ? 's' : ''}` : ' · retard non facturé'}`
                        : punctuality(res.return).text}
                    </span>
                  )}
                  {fmtShortDateTime(res.return.atUtc)} · {res.return.km} km ({km} km parcourus) · carburant : {res.return.fuel}
                  {res.return.notes && <span className="block text-muted">Remarques : {res.return.notes}</span>}
                  {extraKm !== null && extraKm > 0 && (
                    <span className="mt-1 block font-semibold text-amber-800">
                      Dépassement de {extraKm} km{res.quote.extraKmCents !== null ? ` (soit ${euro(extraKm * res.quote.extraKmCents)} à ${euro(res.quote.extraKmCents)}/km${res.quote.lines.some((l) => l.optionId === 'retour_km') ? ', déjà ajouté au total' : ', à facturer séparément'})` : ''}.
                    </span>
                  )}
                </p>
              ) : (
                <>
                <Link href={`/admin/reservations/${res.id}/retour`} className="btn btn-primary btn-lg mb-3 w-full sm:w-auto">
                  Faire le retour étape par étape
                </Link>
                <p className="mb-3 text-xs text-muted">Ou saisie rapide ci-dessous, sans état des lieux détaillé.</p>
                <ActionForm action={A.returnAction} className="grid gap-3 sm:grid-cols-2">
                  <Id id={res.id} />
                  <Field label="Kilométrage au retour" name="km" required inputMode="numeric" />
                  <Field label="Carburant" name="fuel" required />
                  <Field label="Remarques (état, dommages…)" name="notes" className="sm:col-span-2" />
                  <div className="sm:col-span-2">
                    <SubmitButton className="btn btn-primary btn-sm">Enregistrer le retour</SubmitButton>
                  </div>
                </ActionForm>
                </>
              )}
            </div>
          )}

          {res.status === 'terminee' && canManage && (
            <ActionForm action={A.closeAction} className="mt-5 space-y-2 border-t border-line pt-4">
              <Id id={res.id} />
              <SubmitButton className="btn btn-dark btn-sm" confirm="Clôturer définitivement ce dossier ?">
                Clôturer le dossier
              </SubmitButton>
            </ActionForm>
          )}
        </Panel>

        <Panel title="Pièces du dossier" className="lg:col-span-2" aside={<Badge>{docs.length} document{docs.length > 1 ? 's' : ''}</Badge>}>
          <p className="mb-4 text-xs text-muted">Stockage privé, réservé à l’agence : chaque consultation est tracée dans le journal d’audit. Ne déposez jamais de photo de carte bancaire.</p>
          {docs.length ? (
            <ul className="mb-5 divide-y divide-line text-sm">
              {docs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <span>
                    <strong>{DOCUMENT_KINDS[d.kind] ?? 'Document'}</strong> · {d.name.replace(/\.(jpe?g|png|webp|pdf)$/i, '')}
                    <span className="block text-xs text-muted">
                      {(d.size / 1024).toFixed(0)} Ko · déposé le {fmtShortDateTime(d.uploadedAt)} par {d.by}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <a href={`/admin/documents/${res.id}/${d.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                      Consulter
                    </a>
                    {canManage && (
                      <ActionForm action={A.removeDocumentAction} className="">
                        <Id id={res.id} />
                        <input type="hidden" name="docId" value={d.id} />
                        <SubmitButton className="btn btn-danger btn-sm" confirm="Supprimer définitivement ce document ?">
                          Supprimer
                        </SubmitButton>
                      </ActionForm>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mb-5">
              <Empty>Aucune pièce déposée.</Empty>
            </div>
          )}
          {res.status !== 'cloturee' && (
            <ActionForm action={A.uploadDocumentAction} className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]" resetOnSuccess>
              <Id id={res.id} />
              <div>
                <label className="label" htmlFor="kind">
                  Type de pièce
                </label>
                <select id="kind" name="kind" className="input">
                  {Object.entries(DOCUMENT_KINDS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="file">
                  Fichier (PDF, JPEG, PNG ou WebP — 4 Mo max.)
                </label>
                <input id="file" name="file" type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" className="input file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white" />
              </div>
              <SubmitButton className="btn btn-dark btn-sm mb-1">Déposer</SubmitButton>
            </ActionForm>
          )}
        </Panel>

        <Panel title="Historique" className="lg:col-span-2">
          <ul className="space-y-1.5 text-sm">
            {res.history.map((h, i) => (
              <li key={i}>
                <span className="text-muted">{fmtShortDateTime(h.at)}</span> · <strong>{STATUS_LABEL[h.status]}</strong> · {h.by}
                {h.note && ` — ${h.note}`}
              </li>
            ))}
          </ul>
          <Link href="/admin/reservations" className="mt-4 inline-block text-sm underline">
            ← Toutes les réservations
          </Link>
        </Panel>
      </div>
    </>
  );
}
