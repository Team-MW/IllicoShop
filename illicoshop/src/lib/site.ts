import { findConflicts } from './availability';
import type { Period } from './period';
import { computeQuote } from './pricing';
import type { Db, Quote, Vehicle } from './types';

/** Disponibilité et prix total d'un véhicule sur une période (null si la période est invalide). */
export function offerFor(db: Db, v: Vehicle, period: Period): { available: boolean | null; quote: Quote | null } {
  if (period.error || period.startUtc === null || period.endUtc === null) return { available: null, quote: null };
  const available =
    findConflicts({ vehicleId: v.id, startUtc: period.startUtc, endUtc: period.endUtc, prepMinutes: db.settings.prepMinutes, reservations: db.reservations, blocks: db.blocks }).length === 0;
  const quote = v.pricePerDayCents === null ? null : computeQuote(v, period.startUtc, period.endUtc);
  return { available, quote };
}

/** Libellé commercial de l'agence dans la recherche. L'adresse postale complète figure sur la page « L'agence ». */
export const agencyLabel = (db: Db) => `Toulouse — ${db.settings.agency.address}`;
