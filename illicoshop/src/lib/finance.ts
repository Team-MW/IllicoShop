import { advanceAmount } from './pricing';
import { DAY } from './time';
import type { DepositRecord, PaymentRecord, Reservation, Settings } from './types';

export interface Totals {
  totalCents: number;
  paidGrossCents: number;
  refundedCents: number;
  netCents: number;
  dueCents: number;
  toReconcile: number;
}

export function computeTotals(res: Reservation, payments: PaymentRecord[]): Totals {
  const mine = payments.filter((p) => p.reservationId === res.id && p.status === 'succeeded');
  const paidGrossCents = mine.filter((p) => p.kind === 'payment').reduce((s, p) => s + p.amountCents, 0);
  const refundedCents = mine.filter((p) => p.kind === 'refund').reduce((s, p) => s + p.amountCents, 0);
  return {
    totalCents: res.quote.totalCents,
    paidGrossCents,
    refundedCents,
    netCents: paidGrossCents - refundedCents,
    // Le reste dû se compare au payé BRUT : un remboursement partiel (geste
    // commercial) ne fait pas réapparaître un reste à payer.
    dueCents: Math.max(0, res.quote.totalCents - paidGrossCents),
    toReconcile: mine.filter((p) => !p.reconciled).length,
  };
}

export type DepositView = 'aucune' | 'requested' | 'pending' | 'authorized' | 'expired' | 'captured' | 'released' | 'failed' | 'canceled';

export function currentDeposit(res: Reservation, deposits: DepositRecord[]): DepositRecord | null {
  const mine = deposits.filter((d) => d.reservationId === res.id);
  return mine.length ? mine.reduce((a, b) => (b.createdAt >= a.createdAt ? b : a)) : null;
}

/** Une empreinte autorisée devient « expirée » passé sa date de validité. */
export function depositView(dep: DepositRecord | null, now: number): DepositView {
  if (!dep) return 'aucune';
  if (dep.status === 'authorized' && dep.expiresAt !== null && now >= dep.expiresAt) return 'expired';
  return dep.status;
}

export function isDepositActive(view: DepositView): boolean {
  return view === 'requested' || view === 'pending' || view === 'authorized';
}

/** Ce qui empêche la remise des clés. Liste vide = départ autorisé. */
export function departureBlockers(res: Reservation, payments: PaymentRecord[], deposits: DepositRecord[], now: number): string[] {
  const blockers: string[] = [];
  const t = computeTotals(res, payments);
  if (t.dueCents > 0) blockers.push(`Paiement incomplet : il reste ${(t.dueCents / 100).toFixed(2).replace('.', ',')} € à régler.`);
  if (res.depositCents === null) {
    blockers.push('Montant de la caution à confirmer : renseignez-le avant le départ.');
  } else if (res.depositCents > 0) {
    const view = depositView(currentDeposit(res, deposits), now);
    if (view === 'expired') blockers.push('L’empreinte de caution a expiré : une nouvelle autorisation est nécessaire.');
    else if (view !== 'authorized') blockers.push('Caution non autorisée.');
  }
  if (!res.dossier.licenseChecked) blockers.push('Permis de conduire non vérifié.');
  if (!res.dossier.idChecked) blockers.push('Pièce d’identité non vérifiée.');
  if (!res.contract?.signedAt) blockers.push('Contrat de location non signé.');
  return blockers;
}

const PAYABLE = ['attente_paiement', 'attente_validation', 'confirmee', 'en_cours', 'terminee'];

/** Montant à régler en ligne pour que la réservation soit prise en compte (totalité, ou acompte). */
export function requiredToBook(res: Reservation, settings: Settings): number {
  return settings.paymentMode === 'acompte' ? advanceAmount(res.quote.totalCents, settings.advancePercent) : res.quote.totalCents;
}

/** Montant proposé au paiement en ligne (0 = rien à payer en ligne). */
export function onlinePaymentAmount(res: Reservation, payments: PaymentRecord[], settings: Settings): number {
  if (!PAYABLE.includes(res.status)) return 0;
  const t = computeTotals(res, payments);
  if (t.dueCents <= 0) return 0;
  if (settings.paymentMode === 'acompte' && t.paidGrossCents === 0) return advanceAmount(t.totalCents, settings.advancePercent);
  return t.dueCents;
}

/** L'empreinte ne peut pas être prise plus de N jours avant le départ (sinon elle expirerait). */
export function depositWindowOpensAt(res: Reservation, settings: Settings): number {
  return res.startUtc - settings.depositAuthLeadDays * DAY;
}
