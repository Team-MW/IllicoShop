import type { Metadata } from 'next';
import { Badge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { SubmitButton } from '@/components/forms';
import { depositAction, extendAction, payAction } from '../actions';
import { getConfig } from '@/lib/config';
import { getStore } from '@/lib/db';
import { computeTotals, currentDeposit, depositView, depositWindowOpensAt, onlinePaymentAmount } from '@/lib/finance';
import { DEPOSIT_LABEL, DEPOSIT_TONE, METHOD_LABEL, STATUS_LABEL, STATUS_TONE, euro, euroOr } from '@/lib/format';
import { holdsSlot } from '@/lib/availability';
import { fmtDuration, lateDayCents, lateInfo, punctuality } from '@/lib/lateness';
import { cleanupExpired, extensionPreview, findByToken } from '@/lib/services';
import { fmtDateTime, fmtShortDate, fmtShortDateTime, fmtTime } from '@/lib/time';
import type { ReservationStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Suivi de réservation', robots: { index: false, follow: false } };

const STATUS_HELP: Record<ReservationStatus, string> = {
  attente_paiement: 'Votre réservation sera prise en compte dès le paiement.',
  attente_validation: 'Votre paiement est reçu et le véhicule vous est réservé. L’agence valide votre réservation dans les meilleurs délais.',
  confirmee: 'Votre réservation est confirmée. Présentez-vous à l’agence avec votre permis et une pièce d’identité.',
  refusee: 'L’agence n’a pas pu accepter cette demande. Si un paiement a été effectué, il vous sera remboursé.',
  annulee: 'Cette réservation est annulée. Si un paiement a été effectué, il vous sera remboursé.',
  en_cours: 'Bonne route ! Pensez à rendre le véhicule à l’heure prévue.',
  terminee: 'Le véhicule a été rendu. L’agence finalise votre dossier.',
  cloturee: 'Votre dossier est clôturé. Merci de votre confiance.',
};

export default async function SuiviPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await cleanupExpired(); // libère les créneaux restés impayés
  let db = await getStore().read();
  let res = findByToken(db, sp.token);
  if (!res && sp.token) {
    // Réservation créée à l'instant par une autre instance du serveur : on relit à la source.
    db = await getStore().read({ fresh: true });
    res = findByToken(db, sp.token);
  }

  if (!res) {
    return (
      <div className="container-page max-w-xl pt-8 sm:pt-14">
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
  // Étapes du dossier, dans l'ordre vécu par le client.
  const stopped = res.status === 'refusee' || res.status === 'annulee';
  const after = (list: ReservationStatus[]) => list.includes(res.status);
  const depositNeeded = res.depositCents !== 0;
  const depositDone = view === 'authorized' || view === 'captured' || view === 'released';
  const unpaid = res.status === 'attente_paiement';
  const steps = [
    { label: 'Demande', done: true },
    { label: 'Paiement', done: !unpaid && t.dueCents === 0 },
    { label: 'Validation', done: after(['confirmee', 'en_cours', 'terminee', 'cloturee']) },
    ...(depositNeeded ? [{ label: 'Caution', done: depositDone || after(['en_cours', 'terminee', 'cloturee']) }] : []),
    { label: 'Départ', done: after(['en_cours', 'terminee', 'cloturee']) },
    { label: 'Retour', done: after(['terminee', 'cloturee']) },
  ];
  const currentIndex = steps.findIndex((st) => !st.done);
  const late = lateInfo(res, now);
  const nextStep = stopped
    ? STATUS_HELP[res.status]
    : late
      ? `Votre retour était prévu le ${fmtDateTime(res.endUtc)} : vous avez ${late.label} de retard. Rapportez le véhicule dès que possible ou ajoutez une journée ci-dessous. Au-delà d’une heure, chaque journée supplémentaire entamée est facturée ${euro(lateDayCents(res.quote))}.`
    : (res.status === 'terminee' || res.status === 'en_cours') && payAmount > 0
      ? res.status === 'terminee'
        ? `Le véhicule a été rendu. Il reste ${euro(payAmount)} à régler (frais constatés au retour) : payez en ligne ci-dessous ou à l’agence.`
        : `Il reste ${euro(payAmount)} à régler : payez en ligne ci-dessous ou à l’agence.`
      : res.status === 'cloturee' || res.status === 'terminee' || res.status === 'en_cours'
        ? STATUS_HELP[res.status]
      : unpaid
        ? holdsSlot(res, now)
          ? `Réglez ${euro(payAmount)} ci-dessous pour valider votre réservation. Le véhicule vous est retenu jusqu’à ${fmtTime(res.holdUntil!)}.`
          : `Le délai de paiement est dépassé. Réglez ${euro(payAmount)} maintenant pour réserver, si le véhicule est encore disponible.`
        : payAmount > 0
          ? `Réglez ${euro(payAmount)} en ligne ci-dessous.`
          : res.status === 'attente_validation'
            ? 'Votre paiement est reçu et le véhicule vous est réservé. L’agence valide votre réservation dans les meilleurs délais.'
          : canDeposit && now >= windowOpens
            ? 'Déposez la caution ci-dessous (empreinte bancaire, non débitée).'
            : depositNeeded && !depositDone
              ? 'Il reste la caution : l’agence vous indiquera quand et comment la déposer (en ligne ou sur place).'
              : `Tout est prêt. Présentez-vous à l’agence le ${fmtDateTime(res.startUtc)} avec votre permis et une pièce d’identité.`;
  const extension = extensionPreview(db, res);
  const history = db.payments.filter((p) => p.reservationId === res.id && p.status === 'succeeded').sort((a, b) => a.createdAt - b.createdAt);

  return (
    <div className="container-page max-w-4xl pt-5 sm:pt-10">
      {sp.ok && (
        <p role="status" className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          {sp.ok.slice(0, 300)}
        </p>
      )}
      {sp.erreur && (
        <p role="alert" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {sp.erreur.slice(0, 300)}
        </p>
      )}

      <header className="on-dark overflow-hidden rounded-3xl bg-ink text-white">
        <div className="flex flex-wrap items-start justify-between gap-3 p-5 sm:gap-4 sm:p-8">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-white/50 uppercase">Numéro de réservation</p>
            <p className="mt-1 font-display text-[2rem] leading-tight font-extrabold tracking-tight text-lime sm:text-5xl">{res.number}</p>
            <h1 className="mt-3 font-sans text-lg font-semibold tracking-normal">
              {res.vehicleName} · du {fmtShortDate(res.startUtc)} au {fmtShortDate(res.endUtc)}
            </h1>
          </div>
          <Badge tone={STATUS_TONE[res.status]}>{STATUS_LABEL[res.status]}</Badge>
        </div>
        {!stopped && (
          <ol className="grid grid-cols-2 gap-px border-t border-ink-line bg-ink-line sm:grid-cols-3 lg:grid-cols-6" aria-label="Étapes de votre réservation">
            {steps.map((st, i) => {
              const state = st.done ? 'done' : i === currentIndex ? 'current' : 'todo';
              return (
                <li key={st.label} className="flex items-center gap-2.5 bg-ink px-4 py-3.5 text-sm" aria-current={state === 'current' ? 'step' : undefined}>
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      state === 'done' ? 'bg-lime text-ink' : state === 'current' ? 'bg-white text-ink ring-4 ring-white/20' : 'border border-white/25 text-white/40'
                    }`}
                  >
                    {state === 'done' ? <Icon name="check" className="size-3.5" /> : i + 1}
                  </span>
                  <span className={state === 'todo' ? 'text-white/40' : 'font-semibold'}>{st.label}</span>
                </li>
              );
            })}
          </ol>
        )}
      </header>

      <div className={`mt-4 flex items-start gap-3 rounded-2xl border px-5 py-4 ${stopped ? 'border-line bg-white' : 'border-lime-deep/60 bg-lime/25'}`} role="status">
        <Icon name={stopped ? 'info' : 'arrow'} className="mt-0.5 size-5" />
        <div>
          <p className="text-xs font-bold tracking-wide text-ink/60 uppercase">{stopped ? 'État de votre dossier' : 'Prochaine étape'}</p>
          <p className="mt-0.5 font-semibold">{nextStep}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-bold">Votre location</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">Départ</dt>
              <dd className="font-semibold">{fmtDateTime(res.startUtc)}</dd>
            </div>
            <div>
              <dt className="text-muted">Retour</dt>
              <dd className="font-semibold">{fmtDateTime(res.endUtc)}</dd>
              {res.return && punctuality(res.return).known && (
                <dd className={`text-sm ${punctuality(res.return).late ? 'text-red-700' : 'text-emerald-700'}`}>
                  {punctuality(res.return).late ? `Rendu le ${fmtDateTime(res.return.atUtc)}, avec ${fmtDuration(res.return.lateMs!)} de retard` : `Rendu à l’heure, le ${fmtDateTime(res.return.atUtc)}`}
                </dd>
              )}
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
          {extension && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-sm font-bold">Besoin du véhicule plus longtemps ?</p>
              {extension.available ? (
                <form action={extendAction} className="mt-3">
                  <input type="hidden" name="token" value={res.token} />
                  <SubmitButton className="btn btn-outline w-full sm:w-auto" confirm={`Ajouter un jour à votre location pour ${euro(extension.extraCents)} ? Le retour sera reporté au ${fmtDateTime(extension.newEndUtc)}.`}>
                    + 1 jour <span className="font-normal text-muted">(+{euro(extension.extraCents)})</span>
                  </SubmitButton>
                  <p className="mt-2 text-xs text-muted">Nouveau retour : {fmtDateTime(extension.newEndUtc)}. Le jour ajouté se règle ensuite ici, en ligne.</p>
                </form>
              ) : (
                <p className="mt-2 text-sm text-muted">Le véhicule est déjà réservé juste après votre location : la prolongation n’est pas possible en ligne. Contactez l’agence.</p>
              )}
            </div>
          )}
        </section>

        <section className="card p-5 sm:p-6">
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
                <Icon name="lock" className="size-4" /> {unpaid ? 'Payer et réserver' : 'Payer'} {euro(payAmount)} en ligne
              </SubmitButton>
              <p className="mt-2 text-xs text-muted">
                {payAmount < t.dueCents ? `Acompte de ${db.settings.advancePercent} %, le solde sera réglé ensuite. ` : ''}
                Paiement sur une page sécurisée : votre carte n’est jamais communiquée à l’agence.
              </p>
            </form>
          )}
        </section>

        <section className="card p-5 sm:p-6 md:col-span-2">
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
          <section className="card p-5 sm:p-6 md:col-span-2">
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
