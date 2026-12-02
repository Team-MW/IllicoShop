import { billableDays } from './pricing';
import { HOUR } from './time';
import type { Reservation } from './types';

// Retards de restitution : calcul commun au tableau de bord, à la fiche, à l'alerte de l'espace agence,
// au parcours de retour et au suivi du client.

/** Marge tolérée après l'heure de retour prévue avant de facturer une journée de retard. */
export const LATE_GRACE_MS = HOUR;

type LateInput = Pick<Reservation, 'status' | 'return' | 'startUtc' | 'endUtc' | 'quote'>;

/** « 45 min », « 3 h 20 », « 2 j 4 h ». */
export function fmtDuration(ms: number): string {
  const m = Math.max(1, Math.floor(ms / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
  const d = Math.floor(h / 24);
  return `${d} j${h % 24 ? ` ${h % 24} h` : ''}`;
}

/** Jours de retard facturables : tranches de 24 h entamées au-delà de la durée prévue, après la marge d'une heure. */
export function lateDays(res: Pick<Reservation, 'startUtc' | 'endUtc' | 'quote'>, now: number): number {
  if (now <= res.endUtc + LATE_GRACE_MS) return 0;
  return Math.max(0, billableDays(res.startUtc, now) - res.quote.days);
}

export interface LateInfo {
  /** Temps écoulé depuis l'heure de retour prévue. */
  ms: number;
  label: string;
  /** Jours de retard qui seraient facturés si le véhicule était rendu maintenant. */
  days: number;
  feeCents: number;
  /** Encore dans la marge d'une heure : rien n'est facturé. */
  inGrace: boolean;
}

/** Retard d'une location en cours dont le véhicule n'est pas rendu à l'heure prévue (null sinon). */
export function lateInfo(res: LateInput, now: number): LateInfo | null {
  if (res.status !== 'en_cours' || res.return || now <= res.endUtc) return null;
  const days = lateDays(res, now);
  return { ms: now - res.endUtc, label: fmtDuration(now - res.endUtc), days, feeCents: days * res.quote.pricePerDayCents, inGrace: days === 0 };
}
