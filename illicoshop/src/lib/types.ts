// Modèle de données IllicoShop. Tous les montants sont en centimes entiers.
// `null` signifie « inconnu / à confirmer » : jamais remplacé par 0.

export type Role = 'chauffeur' | 'agent' | 'responsable' | 'admin';
export const ROLES: Role[] = ['chauffeur', 'agent', 'responsable', 'admin'];

export type VehicleCategory = 'fourgon' | 'caisse_hayon' | 'camion' | 'remorque';
export type VehicleStatus = 'publie' | 'brouillon';

export interface Photo {
  url: string;
  credit: string;
  license: string;
  sourceUrl: string | null;
}

export interface Vehicle {
  id: string; // code interne : U01, R01…
  name: string;
  category: VehicleCategory;
  status: VehicleStatus;
  /** false = véhicule seulement proposé, pas confirmé par l'agence. */
  confirmed: boolean;
  /** Précision affichée au client, ex. « modèle exact à confirmer ». */
  note: string | null;
  description: string | null;
  pricePerDayCents: number | null;
  depositCents: number | null;
  includedKmPerDay: number | null;
  extraKmCents: number | null;
  seats: number | null;
  fuel: string | null;
  license: string | null;
  volumeM3: number | null;
  payloadKg: number | null;
  tailLift: boolean | null;
  /** Immatriculation : usage interne (contrat), jamais affichée sur le site public. */
  plate?: string | null;
  photos: Photo[];
  createdAt: number;
}

export interface RentalOption {
  id: string;
  label: string;
  priceCents: number | null;
  mode: 'jour' | 'forfait';
  active: boolean;
}

export interface Agency {
  name: string;
  legalName: string | null;
  address: string;
  zip: string;
  city: string;
  phone: string | null;
  email: string | null;
  hours: string | null;
  siret: string | null;
  /** Médiateur de la consommation (nom et coordonnées), obligatoire dans les conditions générales. */
  mediator?: string | null;
}

export interface Settings {
  agency: Agency;
  paymentMode: 'integral' | 'acompte';
  advancePercent: number;
  depositAuthLeadDays: number;
  depositAuthValidityDays: number;
  prepMinutes: number;
  /** null = base TVA à confirmer (les prix sont supposés TTC). */
  pricesIncludeVat: boolean | null;
  /** Conditions particulières imprimées sur le contrat (assurance, franchise, annulation…). null = à confirmer. */
  contractTerms: string | null;
}

export type ReservationStatus =
  | 'attente_paiement'
  | 'attente_validation'
  | 'confirmee'
  | 'refusee'
  | 'annulee'
  | 'en_cours'
  | 'terminee'
  | 'cloturee';

export interface QuoteLine {
  optionId: string;
  label: string;
  mode: 'jour' | 'forfait';
  unitCents: number;
  totalCents: number;
}

export interface Quote {
  days: number;
  pricePerDayCents: number;
  rentalCents: number;
  lines: QuoteLine[];
  optionsCents: number;
  totalCents: number;
  /** Affichée à part : une caution n'est jamais du chiffre d'affaires. */
  depositCents: number | null;
  depositUnknown: boolean;
  includedKm: number | null;
  extraKmCents: number | null;
  ttcHypothesis: boolean;
}

export interface Customer {
  name: string;
  email: string;
  phone: string;
  licenseNumber: string;
  /** Compléments saisis par l'agence pour le contrat (vides tant qu'ils ne sont pas connus). */
  address?: string;
  birthDate?: string;
  birthPlace?: string;
  licenseDate?: string;
  licensePlace?: string;
  idNumber?: string;
}

export type DocumentKind = 'identite' | 'permis' | 'justificatif' | 'dommage' | 'autre';

/** Pièce du dossier client, stockée dans un espace privé (jamais accessible publiquement). */
export interface CustomerDocument {
  id: string;
  kind: DocumentKind;
  name: string;
  mime: string;
  size: number;
  path: string;
  uploadedAt: number;
  by: string;
}

export interface Reservation {
  id: string;
  number: string; // IS-AAAA-NNNN
  token: string; // jeton secret du lien de suivi
  vehicleId: string;
  vehicleName: string;
  startUtc: number;
  endUtc: number;
  status: ReservationStatus;
  customer: Customer;
  /** Prix figés au moment de la réservation. */
  quote: Quote;
  /** Caution figée ; l'agence peut la préciser si elle était inconnue. */
  depositCents: number | null;
  source: 'web' | 'agence';
  createdAt: number;
  dossier: { licenseChecked: boolean; idChecked: boolean; verifiedAt: number | null; verifiedBy: string | null };
  departure: { atUtc: number; km: number; fuel: string; by: string } | null;
  return: {
    atUtc: number;
    km: number;
    fuel: string;
    notes: string;
    by: string;
    /** Retard constaté à la restitution (0 = rendu à l'heure). Absent sur les retours enregistrés avant cette information. */
    lateMs?: number;
    /** Jours de retard facturés au client (0 = retard non facturé ou dans la marge). */
    lateDaysCharged?: number;
  } | null;
  closedAt: number | null;
  /** Réservation en attente de paiement : le créneau est retenu jusqu'à cet instant, puis se libère. */
  holdUntil?: number | null;
  /** Note interne de l'agence (jamais montrée au client). */
  internalNote?: string | null;
  documents?: CustomerDocument[];
  /** E-mails envoyés au client (ou tentés) : date, adresse, résultat. */
  mails?: { kind: 'confirmation'; at: number; to: string; ok: boolean; error: string | null; by: string }[];
  contract?: {
    signedAt: number | null;
    signedBy: string | null;
    /** Contrat rempli à l'écran : champs complétés, cases cochées (« 1 ») et signatures (tracés vectoriels). */
    fields?: Record<string, string>;
    filledAt?: number | null;
    filledBy?: string | null;
  };
  history: { at: number; status: ReservationStatus; by: string; note: string | null }[];
}

export type PaymentMethod = 'stripe' | 'simulation' | 'tpe' | 'manuel';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'canceled';

export interface PaymentRecord {
  id: string;
  reservationId: string;
  kind: 'payment' | 'refund';
  method: PaymentMethod;
  amountCents: number;
  status: PaymentStatus;
  /** Références du prestataire uniquement : jamais de numéro de carte ni de CVV. */
  providerSessionId: string | null;
  providerPaymentIntentId: string | null;
  providerRefundId: string | null;
  tpeRef: string | null;
  last4: string | null;
  /** Les paiements TPE restent « à rapprocher » jusqu'au pointage. */
  reconciled: boolean;
  refundOf: string | null;
  note: string | null;
  by: string | null;
  createdAt: number;
  updatedAt: number;
}

export type DepositStatus = 'requested' | 'pending' | 'authorized' | 'captured' | 'released' | 'failed' | 'canceled';

export interface DepositRecord {
  id: string;
  reservationId: string;
  method: 'stripe' | 'simulation' | 'tpe';
  amountCents: number;
  status: DepositStatus;
  capturedCents: number;
  providerSessionId: string | null;
  providerPaymentIntentId: string | null;
  tpeRef: string | null;
  last4: string | null;
  reconciled: boolean;
  authorizedAt: number | null;
  expiresAt: number | null;
  note: string | null;
  by: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Alert {
  id: string;
  type: 'paiement_apres_annulation' | 'remboursement_a_faire' | 'caution_apres_annulation' | 'ecart_prestataire';
  reservationId: string;
  message: string;
  createdAt: number;
  resolvedAt: number | null;
  resolvedBy: string | null;
}

export interface Block {
  id: string;
  vehicleId: string;
  startUtc: number;
  endUtc: number;
  reason: string;
  by: string;
  createdAt: number;
}

export interface DriverRequest {
  id: string;
  name: string;
  email: string;
  phone: string;
  dateUtc: number | null;
  from: string;
  to: string;
  need: string;
  status: 'nouvelle' | 'traitee';
  createdAt: number;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  salt: string;
  active: boolean;
  createdAt: number;
}

export interface Session {
  idHash: string;
  userId: string;
  expiresAt: number;
}

export interface AuditEntry {
  id: string;
  at: number;
  userEmail: string;
  action: string;
  target: string;
  detail: string;
}

export interface SimSession {
  id: string;
  kind: 'payment' | 'deposit';
  recordId: string;
  amountCents: number;
  status: 'open' | 'done';
  returnUrl: string;
}

export interface Db {
  version: number;
  settings: Settings;
  vehicles: Vehicle[];
  options: RentalOption[];
  reservations: Reservation[];
  payments: PaymentRecord[];
  deposits: DepositRecord[];
  alerts: Alert[];
  blocks: Block[];
  driverRequests: DriverRequest[];
  users: User[];
  sessions: Session[];
  audit: AuditEntry[];
  counters: Record<string, number>;
  idempotency: Record<string, string>;
  processedEvents: string[];
  simSessions: SimSession[];
}

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
