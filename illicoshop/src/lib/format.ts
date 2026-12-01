import { AppError, type DepositStatus, type ReservationStatus, type Role, type VehicleCategory } from './types';
import type { DepositView } from './finance';

export function euro(cents: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

/** Une valeur inconnue s'affiche « à confirmer », jamais 0. */
export const euroOr = (cents: number | null, fallback = 'à confirmer') => (cents === null ? fallback : euro(cents));

/** « 80 », « 80,50 » → centimes. Champ vide → null (inconnu). */
export function parseEuros(raw: FormDataEntryValue | null, label = 'Montant'): number | null {
  const s = String(raw ?? '').trim().replace(/\s|€/g, '').replace(',', '.');
  if (!s) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) throw new AppError(`${label} : valeur invalide.`);
  return Math.round(parseFloat(s) * 100);
}

export function parseIntOrNull(raw: FormDataEntryValue | null, label: string): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (!/^\d{1,9}$/.test(s)) throw new AppError(`${label} : valeur invalide.`);
  return parseInt(s, 10);
}

export const eurosInput = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',').replace(',00', ''));

export const STATUS_LABEL: Record<ReservationStatus, string> = {
  attente_paiement: 'En attente de paiement',
  attente_validation: 'En attente de validation',
  confirmee: 'Confirmée',
  refusee: 'Refusée',
  annulee: 'Annulée',
  en_cours: 'Location en cours',
  terminee: 'Véhicule rendu',
  cloturee: 'Clôturée',
};

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export const STATUS_TONE: Record<ReservationStatus, Tone> = {
  attente_paiement: 'warning',
  attente_validation: 'warning',
  confirmee: 'success',
  refusee: 'danger',
  annulee: 'neutral',
  en_cours: 'info',
  terminee: 'info',
  cloturee: 'neutral',
};

export const DEPOSIT_LABEL: Record<DepositView | DepositStatus, string> = {
  aucune: 'Non demandée',
  requested: 'Demandée',
  pending: 'En cours de dépôt',
  authorized: 'Autorisée',
  expired: 'Expirée',
  captured: 'Encaissée',
  released: 'Libérée',
  failed: 'Échouée',
  canceled: 'Annulée',
};

export const DEPOSIT_TONE: Record<DepositView, Tone> = {
  aucune: 'neutral',
  requested: 'warning',
  pending: 'warning',
  authorized: 'success',
  expired: 'danger',
  captured: 'info',
  released: 'neutral',
  failed: 'danger',
  canceled: 'neutral',
};

export const CATEGORY_LABEL: Record<VehicleCategory, string> = { fourgon: 'Fourgon', caisse_hayon: 'Caisse + hayon', camion: 'Camion', remorque: 'Remorque' };
export const ROLE_LABEL: Record<Role, string> = { chauffeur: 'Chauffeur', agent: 'Agent', responsable: 'Responsable', admin: 'Administrateur' };
export const METHOD_LABEL: Record<string, string> = { stripe: 'En ligne (Stripe)', simulation: 'Simulation (démo)', tpe: 'TPE agence', manuel: 'Espèces, chèque ou virement' };
export const PAYMENT_STATUS_LABEL: Record<string, string> = { pending: 'En attente', succeeded: 'Réussi', failed: 'Échoué', canceled: 'Annulé' };
