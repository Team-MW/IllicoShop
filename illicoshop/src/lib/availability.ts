import type { Block, Reservation, ReservationStatus } from './types';

/** Statuts qui occupent le planning. */
export const BLOCKING_STATUSES: ReservationStatus[] = ['attente_validation', 'confirmee', 'en_cours'];

/** Intervalles semi-ouverts [début, fin) : un retour à 10 h et un départ à 10 h ne se chevauchent pas. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export interface Conflict {
  type: 'reservation' | 'blocage';
  id: string;
  label: string;
}

export function findConflicts(params: {
  vehicleId: string;
  startUtc: number;
  endUtc: number;
  prepMinutes: number;
  reservations: Pick<Reservation, 'id' | 'number' | 'vehicleId' | 'startUtc' | 'endUtc' | 'status'>[];
  blocks: Pick<Block, 'id' | 'vehicleId' | 'startUtc' | 'endUtc' | 'reason'>[];
  excludeReservationId?: string;
}): Conflict[] {
  const prep = params.prepMinutes * 60_000;
  const out: Conflict[] = [];
  for (const r of params.reservations) {
    if (r.vehicleId !== params.vehicleId || r.id === params.excludeReservationId) continue;
    if (!BLOCKING_STATUSES.includes(r.status)) continue;
    // Le temps de préparation s'ajoute après chaque location.
    if (overlaps(params.startUtc, params.endUtc + prep, r.startUtc, r.endUtc + prep)) {
      out.push({ type: 'reservation', id: r.id, label: r.number });
    }
  }
  for (const b of params.blocks) {
    if (b.vehicleId !== params.vehicleId) continue;
    if (overlaps(params.startUtc, params.endUtc, b.startUtc, b.endUtc)) {
      out.push({ type: 'blocage', id: b.id, label: b.reason });
    }
  }
  return out;
}
