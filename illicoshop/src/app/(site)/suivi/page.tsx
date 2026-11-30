import type { Metadata } from 'next';
import { Badge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { SubmitButton } from '@/components/forms';
import { depositAction, payAction } from '../actions';
import { KeepLink } from '@/components/KeepLink';
import { getConfig } from '@/lib/config';
import { getStore } from '@/lib/db';
import { computeTotals, currentDeposit, depositView, depositWindowOpensAt, onlinePaymentAmount } from '@/lib/finance';
import { DEPOSIT_LABEL, DEPOSIT_TONE, METHOD_LABEL, STATUS_LABEL, STATUS_TONE, euro, euroOr } from '@/lib/format';
import { findByToken } from '@/lib/services';
import { fmtDateTime, fmtShortDateTime } from '@/lib/time';
import type { ReservationStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Suivi de réservation', robots: { index: false, follow: false } };

const STATUS_HELP: Record<ReservationStatus, string> = {
  attente_validation: 'Votre demande est bien enregistrée et le véhicule vous est réservé. L’agence la valide dans les meilleurs délais.',
  confirmee: 'Votre réservation est confirmée. Présentez-vous à l’agence avec votre permis et une pièce d’identité.',
  refusee: 'L’agence n’a pas pu accepter cette demande. Si un paiement a été effectué, il vous sera remboursé.',
  annulee: 'Cette réservation est annulée. Si un paiement a été effectué, il vous sera remboursé.',
  en_cours: 'Bonne route ! Pensez à rendre le véhicule à l’heure prévue.',
  terminee: 'Le véhicule a été rendu. L’agence finalise votre dossier.',
  cloturee: 'Votre dossier est clôturé. Merci de votre confiance.',
};

export default async function SuiviPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  let db = await getStore().read();
  let res = findByToken(db, sp.token);
  if (!res && sp.token) {
    // Réservation créée à l'instant par une autre instance du serveur : on relit à la source.
    db = await getStore().read({ fresh: true });
    res = findByToken(db, sp.token);
  }

  if (!res) {
    return (
      <div className="container-page max-w-xl pt-14">
        <h1 className="text-3xl font-extrabold">Suivre ma réservation</h1>
        <p className="mt-3 text-muted">Collez ici le code de suivi figurant dans le lien reçu lors de votre réservation. Pour protéger votre dossier, un simple numéro de réservation ne suffit pas.</p>
        {sp.token && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            Ce code de suivi n’est pas reconnu. Vérifiez qu’il est complet.
          </p>
        )}
        <form method="get" className="card mt-6 space-y-4 p-6">
          <div>
            <label htmlFor="token" className="label">
              Code de suivi
            </label>
            <input id="token" name="token" className="input font-mono" required autoComplete="off" spellCheck={false} />
          </div>
          <button className="btn btn-dark">Afficher ma réservation</button>
        </form>
      </div>
    );
  }

  const now = Date.now();
  const t = computeTotals(res, db.payments);
  const payAmount = onlinePaymentAmount(res, db.payments, db.settings);
  const dep = currentDeposit(res, db.deposits);
  const view = depositView(dep, now);
  const windowOpens = depositWindowOpensAt(res, db.settings);
  const canDeposit = !!dep && dep.method !== 'tpe' && (view === 'requested' || view === 'pending') && ['attente_validation', 'confirmee'].includes(res.status);
  const history = db.payments.filter((p) => p.reservationId === res.id && p.status === 'succeeded').sort((a, b) => a.createdAt - b.createdAt);

  return (
    <div className="container-page max-w-4xl pt-10">
      {sp.nouveau && (
        <div className="mb-6 rounded-2xl bg-lime p-5">
          <p className="flex items-center gap-2 font-bold">
            <Icon name="check" /> Demande envoyée !
          </p>
          <p className="mt-1 text-sm">
            <strong>Conservez votre lien de suivi</strong> : il permet de payer et de suivre votre dossier, et il ne peut pas être retrouvé avec un simple numéro de réservation. Ne le partagez pas.
          </p>
          <KeepLink url={`${getConfig().publicUrl}/suivi?token=${res.token}`} email={res.customer.email} number={res.number} />
        </div>
      )}
      {sp.erreur && (
        <p role="alert" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {sp.erreur.slice(0, 300)}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Réservation {res.number}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{res.vehicleName}</h1>
        </div>
        <Badge tone={STATUS_TONE[res.status]}>{STATUS_LABEL[res.status]}</Badge>
      </div>
      <p className="mt-3 text-muted">{STATUS_HELP[res.status]}</p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-bold">Votre location</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">Départ</dt>
              <dd className="font-semibold">{fmtDateTime(res.startUtc)}</dd>
            </div>
            <div>
              <dt className="text-muted">Retour</dt>
              <dd className="font-semibold">{fmtDateTime(res.endUtc)}</dd>
            </div>
            <div>
              <dt className="text-muted">Agence</dt>
              <dd className="font-semibold">
                {db.settings.agency.address}, {db.settings.agency.zip} {db.settings.agency.city}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Conducteur</dt>
              <dd className="font-semibold">{res.customer.name}</dd>
            </div>
          </dl>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-bold">Prix</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">
                {euro(res.quote.pricePerDayCents)} × {res.quote.days} jour{res.quote.days > 1 ? 's' : ''}
              </dt>
              <dd className="font-semibold">{euro(res.quote.rentalCents)}</dd>
            </div>
            {res.quote.lines.map((l) => (
              <div key={l.optionId} className="flex justify-between">
                <dt className="text-muted">{l.label}</dt>
                <dd className="font-semibold">{euro(l.totalCents)}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-line pt-2.5">
              <dt className="font-bold">Total</dt>
              <dd className="font-bold">{euro(t.totalCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Déjà payé</dt>
              <dd className="font-semibold">{euro(t.paidGrossCents)}</dd>
            </div>
            {t.refundedCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">Remboursé</dt>
                <dd className="font-semibold">{euro(t.refundedCents)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-line pt-2.5">
              <dt className="font-bold">Reste à payer</dt>
              <dd className="font-display text-2xl font-extrabold">{euro(t.dueCents)}</dd>
            </div>
          </dl>
          {payAmount > 0 && (
            <form action={payAction} className="mt-5">
              <input type="hidden" name="token" value={res.token} />
              <SubmitButton className="btn btn-primary btn-lg w-full">
                <Icon name="lock" className="size-4" /> Payer {euro(payAmount)} en ligne
              </SubmitButton>
              <p className="mt-2 text-xs text-muted">
                {payAmount < t.dueCents ? `Acompte de ${db.settings.advancePercent} %, le solde sera réglé ensuite. ` : ''}
                Paiement sur une page sécurisée : votre carte n’est jamais communiquée à l’agence.
              </p>
            </form>
          )}
        </section>

        <section className="card p-6 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Caution</h2>
            <Badge tone={DEPOSIT_TONE[view]}>{DEPOSIT_LABEL[view]}</Badge>
          </div>
          <p className="mt-3 text-sm text-muted">
            Montant : <strong className="text-ink">{euroOr(dep?.amountCents ?? res.depositCents, 'à confirmer par l’agence')}</strong>. La caution est une empreinte bancaire : la somme est bloquée sur votre carte sans être débitée, puis
            libérée au retour du véhicule s’il n’y a pas de dommage.
          </p>
          {view === 'expired' && <p className="mt-3 text-sm font-medium text-red-800">L’empreinte a expiré. L’agence vous en demandera une nouvelle.</p>}
          {view === 'captured' && dep && <p className="mt-3 text-sm font-medium">Montant encaissé : {euro(dep.capturedCents)}.</p>}
          {canDeposit &&
            (now >= windowOpens ? (
              <form action={depositAction} className="mt-5">
                <input type="hidden" name="token" value={res.token} />
                <SubmitButton className="btn btn-dark">
                  <Icon name="shield" className="size-4" /> Déposer la caution de {euro(dep!.amountCents)}
                </SubmitButton>
              </form>
            ) : (
              <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm">
                Vous pourrez déposer la caution à partir du <strong>{fmtDateTime(windowOpens)}</strong> (une empreinte bancaire a une durée de validité limitée).
              </p>
            ))}
        </section>

        {history.length > 0 && (
          <section className="card p-6 md:col-span-2">
            <h2 className="text-lg font-bold">Historique des paiements</h2>
            <ul className="mt-4 divide-y divide-line text-sm">
              {history.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>
                    {p.kind === 'refund' ? 'Remboursement' : 'Paiement'} · {METHOD_LABEL[p.method]}
                    <span className="block text-xs text-muted">{fmtShortDateTime(p.createdAt)}</span>
                  </span>
                  <span className="font-semibold">
                    {p.kind === 'refund' ? '− ' : ''}
                    {euro(p.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
