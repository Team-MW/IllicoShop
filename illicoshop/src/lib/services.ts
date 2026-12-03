import { randomBytes } from 'node:crypto';
import { findConflicts, holdsSlot } from './availability';
import { getConfig } from './config';
import { getStore, newId } from './db';
import {
  computeTotals,
  currentDeposit,
  departureBlockers,
  depositView,
  depositWindowOpensAt,
  isDepositActive,
  onlinePaymentAmount,
  requiredToBook,
} from './finance';
import { deleteFile, putFile, sniffMime } from './files';
import { hashPassword, verifyPassword } from './password';
import { getProvider, ProviderError, type PaymentEvent } from './payments';
import { billableDays, computeQuote } from './pricing';
import { confirmationEmail } from './emails';
import { fmtDuration, lateDayCents, lateDays, punctuality } from './lateness';
import { ID_MAX, ID_MIN, LICENSE_MAX, LICENSE_MIN, PHONE_HINT, birthDateError, formatPhone, isValidIdNumber, isValidLicense, isValidName, isValidPhone, licenseDateError, normalizeDoc } from './validation';
import { sendMail, type MailResult } from './mail';
import { DAY, HOUR, addParisDays, fmtDateTime, parisYear } from './time';
import {
  AppError,
  ROLES,
  type Alert,
  type Customer,
  type CustomerDocument,
  type DocumentKind,
  type Db,
  type DepositRecord,
  type PaymentRecord,
  type Photo,
  type RentalOption,
  type Reservation,
  type ReservationStatus,
  type Role,
  type Settings,
  type User,
  type Vehicle,
  type VehicleCategory,
  type QuoteLine,
} from './types';

// Toute la logique métier passe par ce fichier. Les permissions sont vérifiées
// par l'appelant (actions serveur) ; chaque action sensible est tracée dans l'audit.

const MAX_RENTAL_DAYS = 60;
const MAX_PENDING_PER_EMAIL = 3;
const MAX_WEB_REQUESTS_PER_HOUR = 40;
/** Durée pendant laquelle un créneau est retenu en attendant le paiement. */
export const HOLD_MS = 30 * 60_000;
/** Marge après la fin de la retenue avant d'annuler une réservation restée impayée (paiement en cours de confirmation). */
const HOLD_GRACE_MS = 10 * 60_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function audit(db: Db, actor: string, action: string, target: string, detail = ''): void {
  db.audit.push({ id: newId('aud'), at: Date.now(), userEmail: actor, action, target, detail });
  if (db.audit.length > 5000) db.audit.splice(0, db.audit.length - 5000);
}

function alert(db: Db, type: Alert['type'], reservationId: string, message: string): void {
  if (db.alerts.some((a) => a.type === type && a.reservationId === reservationId && !a.resolvedAt)) return;
  db.alerts.push({ id: newId('alt'), type, reservationId, message, createdAt: Date.now(), resolvedAt: null, resolvedBy: null });
}

const clip = (v: string | undefined, max: number) => (v ?? '').trim().slice(0, max);
const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;

function getRes(db: Db, id: string): Reservation {
  const r = db.reservations.find((x) => x.id === id);
  if (!r) throw new AppError('Réservation introuvable.', 404);
  return r;
}

export function findByToken(db: Db, token: string | null | undefined): Reservation | null {
  if (!token || !/^[a-f0-9]{48}$/.test(token)) return null;
  return db.reservations.find((r) => r.token === token) ?? null;
}

// ───────────────────────── Réservations ─────────────────────────

export function validatePeriod(startUtc: number | null, endUtc: number | null, now: number, allowPastHours = 0): string | null {
  if (startUtc === null || endUtc === null) return 'Date ou heure invalide (cette heure n’existe peut-être pas ce jour-là).';
  if (endUtc <= startUtc) return 'Le retour doit être après le départ.';
  if (startUtc < now - allowPastHours * HOUR) return 'Le départ ne peut pas être dans le passé.';
  if (endUtc - startUtc > MAX_RENTAL_DAYS * DAY) return `La durée maximale est de ${MAX_RENTAL_DAYS} jours. Contactez l’agence pour une location plus longue.`;
  return null;
}

/**
 * Contrôle d'une fiche client. Avec `before` (fiche déjà enregistrée), seules les valeurs modifiées sont contrôlées :
 * une donnée saisie avant l'arrivée d'une règle ne bloque jamais l'enregistrement du reste (départ, contrat…).
 */
export function validateCustomer(c: Customer, requireLicense: boolean, before?: Customer): string | null {
  const changed = (k: keyof Customer) => !before || (c[k] ?? '') !== (before[k] ?? '');
  if (changed('name') && !isValidName(c.name)) return 'Indiquez un nom et un prénom valides (lettres uniquement).';
  if (changed('email') && (!EMAIL_RE.test(c.email) || c.email.length > 200)) return 'Adresse e-mail invalide.';
  if (changed('phone') && !isValidPhone(c.phone)) return `Numéro de téléphone invalide : ${PHONE_HINT}.`;
  if (requireLicense && !c.licenseNumber) return 'Indiquez votre numéro de permis.';
  if (changed('licenseNumber') && c.licenseNumber && !isValidLicense(c.licenseNumber)) return `Numéro de permis invalide : lettres et chiffres uniquement, de ${LICENSE_MIN} à ${LICENSE_MAX} caractères.`;
  if (changed('idNumber') && c.idNumber && !isValidIdNumber(c.idNumber)) return `Numéro de pièce d’identité invalide : lettres et chiffres uniquement, de ${ID_MIN} à ${ID_MAX} caractères.`;
  if (changed('birthDate') && c.birthDate) {
    const e = birthDateError(c.birthDate);
    if (e) return e;
  }
  if (changed('licenseDate') && c.licenseDate) {
    const e = licenseDateError(c.licenseDate, c.birthDate);
    if (e) return e;
  }
  if (changed('address') && c.address && c.address.trim().length < 8) return 'Adresse incomplète : numéro, rue, code postal et ville.';
  return null;
}

/** Mise en forme avant contrôle : téléphone groupé par deux, numéros de documents en majuscules sans espaces. */
function normalizeCustomer(c: Customer): Customer {
  const valid = isValidPhone(c.phone);
  return {
    ...c,
    name: c.name.trim().replace(/\s{2,}/g, ' '),
    email: c.email.trim().toLowerCase(),
    // Un numéro invalide est gardé tel quel : le contrôle le refusera avec un message, au lieu de le tronquer en silence.
    phone: valid ? formatPhone(c.phone) : c.phone.trim(),
    licenseNumber: normalizeDoc(c.licenseNumber ?? '', 60),
    ...(c.idNumber !== undefined ? { idNumber: normalizeDoc(c.idNumber, 60) } : {}),
  };
}

export interface CreateReservationInput {
  vehicleId: string;
  startUtc: number | null;
  endUtc: number | null;
  optionIds: string[];
  customer: Customer;
  idempotencyKey: string | null;
  source: 'web' | 'agence';
  actor: string;
  /** Saisie manuelle par l'agence uniquement : tarif journalier négocié, caution, note interne. */
  pricePerDayOverrideCents?: number | null;
  depositOverrideCents?: number | null;
  internalNote?: string | null;
}

export async function createReservation(input: CreateReservationInput): Promise<Reservation> {
  return await getStore().tx((db) => {
    const key = input.idempotencyKey && /^[\w-]{8,80}$/.test(input.idempotencyKey) ? input.idempotencyKey : null;
    if (key && db.idempotency[key]) {
      const existing = db.reservations.find((r) => r.id === db.idempotency[key]);
      if (existing) return existing; // double clic : même réservation
    }
    const now = Date.now();
    expireUnpaid(db, now);
    const vehicle = db.vehicles.find((v) => v.id === input.vehicleId);
    // Le site ne propose que les véhicules publiés. L'agence peut saisir une réservation sur tout véhicule
    // confirmé de son parc, même non publié (ex. en attente de photo).
    const manual = input.source === 'agence';
    if (!vehicle || (manual ? !vehicle.confirmed : vehicle.status !== 'publie')) throw new AppError('Ce véhicule n’est pas réservable.', 404);
    const periodError = validatePeriod(input.startUtc, input.endUtc, now, input.source === 'agence' ? 12 : 0);
    if (periodError) throw new AppError(periodError);
    const startUtc = input.startUtc!;
    const endUtc = input.endUtc!;
    let customer: Customer = {
      name: input.customer.name.trim(),
      email: input.customer.email.trim().toLowerCase(),
      phone: input.customer.phone.trim(),
      licenseNumber: input.customer.licenseNumber.trim(),
      // Compléments saisis par l'agence (contrat) : ignorés pour une demande venant du site.
      ...(manual
        ? {
            address: clip(input.customer.address, 300),
            birthDate: clip(input.customer.birthDate, 10),
            birthPlace: clip(input.customer.birthPlace, 120),
            licenseDate: clip(input.customer.licenseDate, 10),
            licensePlace: clip(input.customer.licensePlace, 120),
            idNumber: clip(input.customer.idNumber, 60),
          }
        : {}),
    };
    const customerError = validateCustomer((customer = normalizeCustomer(customer)), input.source === 'web');
    if (customerError) throw new AppError(customerError);
    const options: RentalOption[] = [...new Set(input.optionIds)].map((id) => {
      const o = db.options.find((x) => x.id === id);
      if (!o || !o.active || o.priceCents === null) throw new AppError('Option indisponible.');
      return o;
    });
    if (input.source === 'web') {
      // Garde-fous contre les demandes abusives : sans eux, de fausses demandes pourraient bloquer tout le planning.
      const pending = db.reservations.filter((r) => r.status === 'attente_validation' || (r.status === 'attente_paiement' && holdsSlot(r, now)));
      if (pending.filter((r) => r.customer.email === customer.email).length >= MAX_PENDING_PER_EMAIL) {
        throw new AppError('Vous avez déjà plusieurs demandes en attente de validation. Attendez la réponse de l’agence ou contactez-la directement.', 429);
      }
      if (db.reservations.filter((r) => r.source === 'web' && r.createdAt > now - HOUR).length >= MAX_WEB_REQUESTS_PER_HOUR) {
        throw new AppError('Le site reçoit trop de demandes en ce moment. Réessayez un peu plus tard ou contactez l’agence.', 429);
      }
    }
    // Revérification atomique de la disponibilité juste avant l'écriture.
    const conflicts = findConflicts({
      vehicleId: vehicle.id,
      startUtc,
      endUtc,
      prepMinutes: db.settings.prepMinutes,
      reservations: db.reservations,
      blocks: db.blocks,
    });
    if (conflicts.length) throw new AppError('Ce véhicule n’est plus disponible sur ces dates.', 409);

    const override = manual ? input.pricePerDayOverrideCents : null;
    if (override !== null && override !== undefined && (!Number.isInteger(override) || override < 0)) throw new AppError('Tarif journalier invalide.');
    const deposit = manual && input.depositOverrideCents !== null && input.depositOverrideCents !== undefined ? input.depositOverrideCents : vehicle.depositCents;
    if (deposit !== null && (!Number.isInteger(deposit) || deposit < 0)) throw new AppError('Caution invalide.');
    const quote = computeQuote({ ...vehicle, pricePerDayCents: override ?? vehicle.pricePerDayCents, depositCents: deposit }, startUtc, endUtc, options);
    const year = parisYear(now);
    const n = (db.counters[`res-${year}`] ?? 0) + 1;
    db.counters[`res-${year}`] = n;
    // Sur le site, le paiement est obligatoire pour réserver : la demande attend le paiement, créneau retenu 30 minutes.
    const status: ReservationStatus = input.source === 'agence' ? 'confirmee' : 'attente_paiement';
    const res: Reservation = {
      id: newId('res'),
      number: `IS-${year}-${String(n).padStart(4, '0')}`,
      token: randomBytes(24).toString('hex'),
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      startUtc,
      endUtc,
      status,
      customer,
      quote,
      depositCents: deposit,
      source: input.source,
      createdAt: now,
      dossier: { licenseChecked: false, idChecked: false, verifiedAt: null, verifiedBy: null },
      departure: null,
      return: null,
      closedAt: null,
      holdUntil: status === 'attente_paiement' ? now + HOLD_MS : null,
      internalNote: manual ? clip(input.internalNote ?? undefined, 1000) || null : null,
      history: [{ at: now, status, by: input.actor, note: null }],
    };
    db.reservations.push(res);
    if (key) db.idempotency[key] = res.id;
    audit(db, input.actor, 'reservation.creation', res.number, `${vehicle.id} · ${fmtDateTime(startUtc)} → ${fmtDateTime(endUtc)} · ${euros(quote.totalCents)}`);
    return res;
  });
}

const EXTENDABLE: ReservationStatus[] = ['attente_validation', 'confirmee', 'en_cours'];

/** Ce que coûterait l'ajout de jours, sans rien modifier (null si la prolongation est impossible). */
export function extensionPreview(db: Db, res: Reservation, days = 1): { newEndUtc: number; extraCents: number; available: boolean } | null {
  if (!EXTENDABLE.includes(res.status) || days < 1) return null;
  const newEndUtc = addParisDays(res.endUtc, days);
  const newDays = billableDays(res.startUtc, newEndUtc);
  const perDayOptions = res.quote.lines.filter((l) => l.mode === 'jour').reduce((sum, l) => sum + l.unitCents, 0);
  const extraCents = (newDays - res.quote.days) * (res.quote.pricePerDayCents + perDayOptions);
  const available =
    newEndUtc - res.startUtc <= MAX_RENTAL_DAYS * DAY &&
    findConflicts({ vehicleId: res.vehicleId, startUtc: res.startUtc, endUtc: newEndUtc, prepMinutes: db.settings.prepMinutes, reservations: db.reservations, blocks: db.blocks, excludeReservationId: res.id }).length === 0;
  return { newEndUtc, extraCents, available };
}

/**
 * Ajoute des jours à une réservation (par le client depuis son suivi, ou par l'agence sur place).
 * Le tarif journalier reste celui figé à la réservation ; la disponibilité est revérifiée de façon atomique.
 */
export async function extendReservation(ref: { id?: string; token?: string }, days: number, actor: string): Promise<{ number: string; extraCents: number; token: string }> {
  return getStore().tx((db) => {
    const res = ref.id ? getRes(db, ref.id) : findByToken(db, ref.token);
    if (!res) throw new AppError('Réservation introuvable.', 404);
    if (!Number.isInteger(days) || days < 1 || days > 14) throw new AppError('Nombre de jours invalide.');
    if (!EXTENDABLE.includes(res.status)) throw new AppError('Cette réservation ne peut plus être prolongée.');
    const preview = extensionPreview(db, res, days)!;
    if (preview.newEndUtc - res.startUtc > MAX_RENTAL_DAYS * DAY) throw new AppError(`La durée maximale est de ${MAX_RENTAL_DAYS} jours.`);
    if (!preview.available) throw new AppError('Le véhicule n’est pas disponible pour cette prolongation : il est déjà réservé ensuite.', 409);
    const oldDays = res.quote.days;
    const newDays = billableDays(res.startUtc, preview.newEndUtc);
    const lines = res.quote.lines.map((l) => (l.mode === 'jour' ? { ...l, totalCents: l.unitCents * newDays } : l));
    const optionsCents = lines.reduce((sum, l) => sum + l.totalCents, 0);
    const rentalCents = res.quote.pricePerDayCents * newDays;
    res.quote = {
      ...res.quote,
      days: newDays,
      rentalCents,
      lines,
      optionsCents,
      totalCents: rentalCents + optionsCents,
      includedKm: res.quote.includedKm === null ? null : Math.round((res.quote.includedKm / oldDays) * newDays),
    };
    res.endUtc = preview.newEndUtc;
    res.history.push({ at: Date.now(), status: res.status, by: actor, note: `Prolongation de ${days} jour${days > 1 ? 's' : ''} (+${euros(preview.extraCents)})` });
    audit(db, actor, 'reservation.prolongation', res.number, `+${days} j · nouveau retour ${fmtDateTime(res.endUtc)} · +${euros(preview.extraCents)}`);
    return { number: res.number, extraCents: preview.extraCents, token: res.token };
  });
}

/** Annule les réservations du site restées impayées une fois leur délai (et sa marge) écoulé. */
function expireUnpaid(db: Db, now: number): number {
  let n = 0;
  for (const res of db.reservations) {
    if (res.status !== 'attente_paiement' || !res.holdUntil || res.holdUntil + HOLD_GRACE_MS > now) continue;
    if (computeTotals(res, db.payments).paidGrossCents > 0) continue; // un paiement partiel existe : à traiter par l'agence
    res.holdUntil = null;
    pushStatus(res, 'annulee', 'système', 'Paiement non reçu dans le délai');
    n++;
  }
  return n;
}

/** Nettoyage à la demande (pages de l'agence, suivi) : n'écrit que s'il y a réellement quelque chose à annuler. */
export async function cleanupExpired(): Promise<void> {
  const now = Date.now();
  const db = await getStore().read();
  if (!db.reservations.some((r) => r.status === 'attente_paiement' && r.holdUntil && r.holdUntil + HOLD_GRACE_MS <= now)) return;
  await getStore().tx((d) => void expireUnpaid(d, Date.now()));
}

/**
 * Appelé après chaque encaissement : une réservation « en attente de paiement » devient une vraie demande
 * dès que le montant exigé est réglé. Si le délai était dépassé et que le créneau a été pris entre-temps,
 * elle est annulée et une alerte demande le remboursement.
 */
function markBookedIfPaid(db: Db, res: Reservation): void {
  if (res.status !== 'attente_paiement') return;
  if (computeTotals(res, db.payments).paidGrossCents < requiredToBook(res, db.settings)) return;
  const now = Date.now();
  const taken =
    !holdsSlot(res, now) &&
    findConflicts({ vehicleId: res.vehicleId, startUtc: res.startUtc, endUtc: res.endUtc, prepMinutes: db.settings.prepMinutes, reservations: db.reservations, blocks: db.blocks, excludeReservationId: res.id, now }).length > 0;
  res.holdUntil = null;
  if (taken) pushStatus(res, 'annulee', 'système', 'Paiement reçu après le délai : créneau déjà pris');
  else pushStatus(res, 'attente_validation', 'système', 'Paiement reçu');
}

const MANUAL_TRANSITIONS: Partial<Record<ReservationStatus, ReservationStatus[]>> = {
  // L'agence peut accepter une demande sans paiement en ligne (règlement prévu au comptoir), ou l'annuler.
  attente_paiement: ['attente_validation', 'annulee'],
  attente_validation: ['confirmee', 'refusee', 'annulee'],
  confirmee: ['annulee'],
};

export function allowedTransitions(status: ReservationStatus): ReservationStatus[] {
  return MANUAL_TRANSITIONS[status] ?? [];
}

function pushStatus(res: Reservation, status: ReservationStatus, by: string, note: string | null = null) {
  res.status = status;
  res.history.push({ at: Date.now(), status, by, note });
}

export async function setReservationStatus(id: string, to: ReservationStatus, actor: string, note: string | null = null): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, id);
    if (!allowedTransitions(res.status).includes(to)) throw new AppError('Changement de statut non autorisé.');
    res.holdUntil = null;
    pushStatus(res, to, actor, note);
    if (to === 'refusee' || to === 'annulee') {
      const t = computeTotals(res, db.payments);
      if (t.netCents > 0) alert(db, 'remboursement_a_faire', res.id, `${res.number} : ${euros(t.netCents)} encaissés à rembourser après ${to === 'refusee' ? 'refus' : 'annulation'}.`);
      const dep = currentDeposit(res, db.deposits);
      if (dep && (dep.status === 'requested' || dep.status === 'pending')) {
        dep.status = 'canceled';
        dep.updatedAt = Date.now();
      } else if (dep && dep.status === 'authorized') {
        alert(db, 'caution_apres_annulation', res.id, `${res.number} : une empreinte de caution est encore active, à libérer.`);
      }
    }
    audit(db, actor, 'reservation.statut', res.number, `→ ${to}${note ? ` (${note})` : ''}`);
  });
}

// ───────────────────────── Paiement en ligne ─────────────────────────

function returnUrl(token: string, recordId: string): string {
  return `${getConfig().publicUrl}/paiement?token=${token}&rec=${recordId}`;
}

/** Crée une session de paiement hébergée et renvoie l'URL où envoyer le client. */
export async function startOnlinePayment(token: string): Promise<string> {
  const provider = getProvider();
  const prepared = await getStore().tx((db) => {
    const res = findByToken(db, token);
    if (!res) throw new AppError('Réservation introuvable.', 404);
    const amountCents = onlinePaymentAmount(res, db.payments, db.settings);
    if (amountCents <= 0) throw new AppError('Aucun paiement en ligne n’est attendu pour cette réservation.');
    const now = Date.now();
    if (res.status === 'attente_paiement') {
      // Délai dépassé : on ne laisse payer que si le véhicule est toujours libre, puis on retient de nouveau le créneau.
      if (!holdsSlot(res, now) && findConflicts({ vehicleId: res.vehicleId, startUtc: res.startUtc, endUtc: res.endUtc, prepMinutes: db.settings.prepMinutes, reservations: db.reservations, blocks: db.blocks, excludeReservationId: res.id, now }).length) {
        throw new AppError('Le délai de paiement est dépassé et ce véhicule a été réservé entre-temps. Choisissez d’autres dates.', 409);
      }
      res.holdUntil = now + HOLD_MS;
    }
    const rec: PaymentRecord = {
      id: newId('pay'),
      reservationId: res.id,
      kind: 'payment',
      method: provider.name,
      amountCents,
      status: 'pending',
      providerSessionId: null,
      providerPaymentIntentId: null,
      providerRefundId: null,
      tpeRef: null,
      last4: null,
      reconciled: true,
      refundOf: null,
      note: null,
      by: 'client',
      createdAt: now,
      updatedAt: now,
    };
    db.payments.push(rec);
    return { recordId: rec.id, amountCents, number: res.number, email: res.customer.email };
  });
  const session = await provider.createCheckout({
    kind: 'payment',
    recordId: prepared.recordId,
    amountCents: prepared.amountCents,
    label: `Location ${prepared.number}`,
    customerEmail: prepared.email,
    returnUrl: returnUrl(token, prepared.recordId),
  });
  await getStore().tx((db) => {
    const rec = db.payments.find((p) => p.id === prepared.recordId);
    if (rec) rec.providerSessionId = session.sessionId;
  });
  return session.url;
}

/** Crée la session d'empreinte bancaire (capture manuelle) pour une caution demandée. */
export async function startDepositCheckout(token: string): Promise<string> {
  const provider = getProvider();
  const prepared = await getStore().tx((db) => {
    const res = findByToken(db, token);
    if (!res) throw new AppError('Réservation introuvable.', 404);
    const dep = currentDeposit(res, db.deposits);
    if (!dep || (dep.status !== 'requested' && dep.status !== 'pending') || dep.method === 'tpe') {
      throw new AppError('Aucune caution n’est demandée pour cette réservation.');
    }
    if (!['attente_validation', 'confirmee'].includes(res.status)) throw new AppError('Cette réservation n’accepte plus de caution.');
    const now = Date.now();
    if (now < depositWindowOpensAt(res, db.settings)) {
      throw new AppError(`La caution pourra être déposée à partir du ${fmtDateTime(depositWindowOpensAt(res, db.settings))}.`);
    }
    // Une nouvelle tentative remplace la précédente : identifiant neuf, donc nouvelle session.
    if (dep.status === 'pending') {
      dep.status = 'canceled';
      dep.updatedAt = now;
      const next: DepositRecord = { ...dep, id: newId('dep'), status: 'pending', providerSessionId: null, providerPaymentIntentId: null, createdAt: now, updatedAt: now };
      db.deposits.push(next);
      return { recordId: next.id, amountCents: next.amountCents, number: res.number, email: res.customer.email };
    }
    dep.status = 'pending';
    dep.method = provider.name;
    dep.updatedAt = now;
    return { recordId: dep.id, amountCents: dep.amountCents, number: res.number, email: res.customer.email };
  });
  const session = await provider.createCheckout({
    kind: 'deposit',
    recordId: prepared.recordId,
    amountCents: prepared.amountCents,
    label: `Caution (empreinte non débitée) — ${prepared.number}`,
    customerEmail: prepared.email,
    returnUrl: returnUrl(token, prepared.recordId),
  });
  await getStore().tx((db) => {
    const dep = db.deposits.find((d) => d.id === prepared.recordId);
    if (dep) dep.providerSessionId = session.sessionId;
  });
  return session.url;
}

/**
 * Point unique d'application des événements de paiement (webhook Stripe,
 * simulation, synchronisation manuelle). Dédoublonné par identifiant.
 */
export async function applyPaymentEvent(evt: PaymentEvent): Promise<'applied' | 'duplicate' | 'ignored'> {
  return await getStore().tx((db) => {
    if (db.processedEvents.includes(evt.id)) return 'duplicate';
    db.processedEvents.push(evt.id);
    if (db.processedEvents.length > 5000) db.processedEvents.splice(0, db.processedEvents.length - 5000);
    const now = Date.now();
    const match = (r: { id: string; providerSessionId: string | null; providerPaymentIntentId: string | null }) =>
      (!!evt.recordId && r.id === evt.recordId) ||
      (!!evt.sessionId && r.providerSessionId === evt.sessionId) ||
      (!!evt.paymentIntentId && r.providerPaymentIntentId === evt.paymentIntentId);
    const pay = db.payments.find((p) => p.kind === 'payment' && match(p));
    const dep = pay ? undefined : db.deposits.find(match);

    if (pay) {
      const res = getRes(db, pay.reservationId);
      if (evt.paymentIntentId) pay.providerPaymentIntentId = evt.paymentIntentId;
      if (evt.sessionId && !pay.providerSessionId) pay.providerSessionId = evt.sessionId;
      pay.updatedAt = now;
      switch (evt.type) {
        case 'succeeded': {
          if (pay.status === 'succeeded') return 'ignored';
          pay.status = 'succeeded';
          if (typeof evt.amountCents === 'number' && evt.amountCents > 0) pay.amountCents = evt.amountCents;
          audit(db, 'prestataire', 'paiement.recu', res.number, `${euros(pay.amountCents)} (${pay.method})`);
          markBookedIfPaid(db, res);
          // Un paiement arrivé après annulation n'est jamais perdu en silence.
          if (res.status === 'annulee' || res.status === 'refusee') {
            alert(db, 'paiement_apres_annulation', res.id, `${res.number} : paiement de ${euros(pay.amountCents)} reçu après annulation, à rembourser.`);
          }
          const t = computeTotals(res, db.payments);
          if (t.paidGrossCents > t.totalCents) {
            alert(db, 'ecart_prestataire', res.id, `${res.number} : trop-perçu de ${euros(t.paidGrossCents - t.totalCents)}, à rembourser.`);
          }
          return 'applied';
        }
        case 'failed':
          if (pay.status === 'pending') pay.status = 'failed';
          return 'applied';
        case 'expired':
        case 'canceled':
          if (pay.status === 'pending' || pay.status === 'failed') pay.status = 'canceled';
          return 'applied';
        case 'refunded': {
          // Remboursement fait hors de l'application (tableau de bord Stripe) : on aligne nos écritures.
          const known = db.payments.filter((p) => p.kind === 'refund' && p.refundOf === pay.id && (p.status === 'succeeded' || p.status === 'pending')).reduce((s, p) => s + p.amountCents, 0);
          const missing = (evt.amountCents ?? 0) - known;
          if (missing > 0) {
            db.payments.push({
              ...pay,
              id: newId('pay'),
              kind: 'refund',
              amountCents: missing,
              status: 'succeeded',
              providerSessionId: null,
              providerRefundId: null,
              refundOf: pay.id,
              note: 'Remboursement constaté chez le prestataire',
              by: 'prestataire',
              createdAt: now,
              updatedAt: now,
            });
            audit(db, 'prestataire', 'paiement.remboursement', res.number, `${euros(missing)} (constaté chez le prestataire)`);
          }
          return 'applied';
        }
        default:
          return 'ignored';
      }
    }

    if (dep) {
      const res = getRes(db, dep.reservationId);
      if (evt.paymentIntentId) dep.providerPaymentIntentId = evt.paymentIntentId;
      if (evt.sessionId && !dep.providerSessionId) dep.providerSessionId = evt.sessionId;
      dep.updatedAt = now;
      switch (evt.type) {
        case 'authorized':
          if (dep.status !== 'pending' && dep.status !== 'requested' && dep.status !== 'failed') return 'ignored';
          dep.status = 'authorized';
          dep.authorizedAt = now;
          dep.expiresAt = now + db.settings.depositAuthValidityDays * DAY;
          audit(db, 'prestataire', 'caution.autorisee', res.number, euros(dep.amountCents));
          if (res.status === 'annulee' || res.status === 'refusee') {
            alert(db, 'caution_apres_annulation', res.id, `${res.number} : empreinte de caution autorisée après annulation, à libérer.`);
          }
          return 'applied';
        case 'succeeded': // l'empreinte a été encaissée
          if (dep.status === 'captured') return 'ignored';
          dep.status = 'captured';
          dep.capturedCents = evt.amountCents ?? dep.amountCents;
          return 'applied';
        case 'failed':
          if (dep.status === 'pending') dep.status = 'failed';
          return 'applied';
        case 'expired':
          if (dep.status === 'pending') dep.status = 'requested'; // le client pourra réessayer
          return 'applied';
        case 'canceled':
          if (dep.status === 'authorized') dep.status = 'released';
          else if (dep.status === 'pending') dep.status = 'canceled';
          return 'applied';
        default:
          return 'ignored';
      }
    }
    return 'ignored';
  });
}

/** Résultat choisi sur la page de simulation (démo uniquement). */
export async function completeSimulation(sessionId: string, outcome: 'success' | 'refused' | 'canceled'): Promise<string> {
  if (getProvider().name !== 'simulation') throw new AppError('Simulation indisponible.', 404);
  const sim = await getStore().tx((db) => {
    const s = db.simSessions.find((x) => x.id === sessionId);
    if (!s) throw new AppError('Session de simulation introuvable.', 404);
    if (s.status !== 'open') return { ...s, already: true };
    s.status = 'done';
    return { ...s, already: false };
  });
  if (!sim.already) {
    const type = outcome === 'success' ? (sim.kind === 'deposit' ? 'authorized' : 'succeeded') : outcome === 'refused' ? 'failed' : 'expired';
    await applyPaymentEvent({ id: `sim:${sim.id}:${outcome}`, type, recordId: sim.recordId, sessionId: sim.id, paymentIntentId: `simpi_${sim.id}`, amountCents: sim.amountCents });
  }
  return sim.returnUrl;
}

/** Interroge le prestataire pour un enregistrement en attente (webhook manqué). */
export async function syncRecord(recordId: string): Promise<boolean> {
  const db = (await getStore().read());
  const pay = db.payments.find((p) => p.id === recordId);
  const dep = db.deposits.find((d) => d.id === recordId);
  const rec = pay ?? dep;
  if (!rec || rec.status !== 'pending' || !rec.providerSessionId) return false;
  const evt = await getProvider().syncSession(rec.providerSessionId, pay ? 'payment' : 'deposit');
  if (!evt) return false;
  return (await applyPaymentEvent(evt)) === 'applied';
}

export async function syncAllPending(actor: string): Promise<number> {
  const db = (await getStore().read());
  const ids = [...db.payments, ...db.deposits].filter((r) => r.status === 'pending' && r.providerSessionId).map((r) => r.id);
  let updated = 0;
  for (const id of ids) if (await syncRecord(id)) updated++;
  await getStore().tx((d) => audit(d, actor, 'paiement.synchronisation', 'prestataire', `${ids.length} en attente, ${updated} mis à jour`));
  return updated;
}

// ───────────────────────── Paiements en agence ─────────────────────────

function assertTpeRef(db: Db, tpeRef: string, last4: string) {
  if (!/^[\w./-]{3,40}$/.test(tpeRef)) throw new AppError('Référence du ticket TPE invalide (3 à 40 caractères, sans espace).');
  // Seuls les 4 derniers chiffres sont notés : jamais le numéro complet.
  if (last4 && !/^\d{4}$/.test(last4)) throw new AppError('Indiquez uniquement les 4 derniers chiffres de la carte.');
  const taken = db.payments.some((p) => p.tpeRef === tpeRef) || db.deposits.some((d) => d.tpeRef === tpeRef);
  if (taken) throw new AppError('Cette référence de ticket TPE est déjà enregistrée.', 409);
}

export async function recordTpePayment(resId: string, input: { amountCents: number; tpeRef: string; last4: string }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (['refusee', 'annulee', 'cloturee'].includes(res.status)) throw new AppError('Cette réservation n’accepte plus de paiement.');
    const t = computeTotals(res, db.payments);
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new AppError('Montant invalide.');
    if (input.amountCents > t.dueCents) throw new AppError(`Le montant dépasse le reste dû (${euros(t.dueCents)}).`);
    assertTpeRef(db, input.tpeRef, input.last4);
    const now = Date.now();
    db.payments.push({
      id: newId('pay'),
      reservationId: res.id,
      kind: 'payment',
      method: 'tpe',
      amountCents: input.amountCents,
      status: 'succeeded',
      providerSessionId: null,
      providerPaymentIntentId: null,
      providerRefundId: null,
      tpeRef: input.tpeRef,
      last4: input.last4 || null,
      reconciled: false,
      refundOf: null,
      note: null,
      by: actor,
      createdAt: now,
      updatedAt: now,
    });
    audit(db, actor, 'paiement.tpe', res.number, `${euros(input.amountCents)} · ticket ${input.tpeRef}`);
    markBookedIfPaid(db, res);
  });
}

export const MANUAL_MEANS = { especes: 'Espèces', cheque: 'Chèque', virement: 'Virement' } as const;
export type ManualMeans = keyof typeof MANUAL_MEANS;

/** Paiement reçu à l'agence hors terminal : espèces, chèque ou virement. */
export async function recordManualPayment(resId: string, input: { amountCents: number; means: ManualMeans; note: string }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (['refusee', 'annulee', 'cloturee'].includes(res.status)) throw new AppError('Cette réservation n’accepte plus de paiement.');
    if (!(input.means in MANUAL_MEANS)) throw new AppError('Moyen de paiement invalide.');
    const t = computeTotals(res, db.payments);
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new AppError('Montant invalide.');
    if (input.amountCents > t.dueCents) throw new AppError(`Le montant dépasse le reste dû (${euros(t.dueCents)}).`);
    const now = Date.now();
    const note = [MANUAL_MEANS[input.means], clip(input.note, 200)].filter(Boolean).join(' · ');
    db.payments.push({
      id: newId('pay'),
      reservationId: res.id,
      kind: 'payment',
      method: 'manuel',
      amountCents: input.amountCents,
      status: 'succeeded',
      providerSessionId: null,
      providerPaymentIntentId: null,
      providerRefundId: null,
      tpeRef: null,
      last4: null,
      reconciled: true,
      refundOf: null,
      note,
      by: actor,
      createdAt: now,
      updatedAt: now,
    });
    audit(db, actor, 'paiement.manuel', res.number, `${euros(input.amountCents)} · ${note}`);
    markBookedIfPaid(db, res);
  });
}

export async function refundPayment(resId: string, input: { paymentId: string; amountCents: number; note: string }, actor: string): Promise<void> {
  const provider = getProvider();
  const prepared = await getStore().tx((db) => {
    const res = getRes(db, resId);
    const pay = db.payments.find((p) => p.id === input.paymentId && p.reservationId === res.id && p.kind === 'payment' && p.status === 'succeeded');
    if (!pay) throw new AppError('Paiement introuvable.');
    const already = db.payments.filter((p) => p.kind === 'refund' && p.refundOf === pay.id && p.status !== 'failed' && p.status !== 'canceled').reduce((s, p) => s + p.amountCents, 0);
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new AppError('Montant invalide.');
    if (input.amountCents > pay.amountCents - already) throw new AppError(`Le remboursement dépasse le montant remboursable (${euros(pay.amountCents - already)}).`);
    const online = pay.method === 'stripe' || pay.method === 'simulation';
    if (!online && input.note.trim().length < 3) throw new AppError('Pour un remboursement manuel, indiquez comment il a été effectué.');
    const now = Date.now();
    const rec: PaymentRecord = {
      id: newId('pay'),
      reservationId: res.id,
      kind: 'refund',
      method: online ? pay.method : 'manuel',
      amountCents: input.amountCents,
      status: online ? 'pending' : 'succeeded',
      providerSessionId: null,
      providerPaymentIntentId: pay.providerPaymentIntentId,
      providerRefundId: null,
      tpeRef: null,
      last4: null,
      reconciled: online,
      refundOf: pay.id,
      note: input.note.trim() || null,
      by: actor,
      createdAt: now,
      updatedAt: now,
    };
    db.payments.push(rec);
    if (!online) audit(db, actor, 'paiement.remboursement', res.number, `${euros(rec.amountCents)} (manuel : ${rec.note})`);
    return { online, refundId: rec.id, pi: pay.providerPaymentIntentId, number: res.number };
  });
  if (!prepared.online) return;
  try {
    const out = await provider.refund(prepared.pi, input.amountCents, `refund-${prepared.refundId}`);
    await getStore().tx((db) => {
      const rec = db.payments.find((p) => p.id === prepared.refundId)!;
      rec.status = 'succeeded';
      rec.providerRefundId = out.refundId;
      rec.updatedAt = Date.now();
      audit(db, actor, 'paiement.remboursement', prepared.number, `${euros(rec.amountCents)} (${rec.method})`);
    });
  } catch (e) {
    await getStore().tx((db) => {
      const rec = db.payments.find((p) => p.id === prepared.refundId)!;
      rec.status = 'failed';
      rec.updatedAt = Date.now();
    });
    throw e;
  }
}

export async function reconcileRecord(recordId: string, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const rec = db.payments.find((p) => p.id === recordId) ?? db.deposits.find((d) => d.id === recordId);
    if (!rec) throw new AppError('Écriture introuvable.', 404);
    rec.reconciled = true;
    rec.updatedAt = Date.now();
    audit(db, actor, 'paiement.rapprochement', getRes(db, rec.reservationId).number, rec.tpeRef ?? rec.id);
  });
}

export async function resolveAlert(alertId: string, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const a = db.alerts.find((x) => x.id === alertId);
    if (!a) throw new AppError('Alerte introuvable.', 404);
    a.resolvedAt = Date.now();
    a.resolvedBy = actor;
    audit(db, actor, 'alerte.resolue', getRes(db, a.reservationId).number, a.message);
  });
}

// ───────────────────────── Caution ─────────────────────────

function resolveDepositAmount(res: Reservation, amountCents: number | null): number {
  if (amountCents !== null) {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new AppError('Montant de caution invalide.');
    res.depositCents = amountCents;
  }
  // Une caution inconnue n'est jamais remplacée par 0.
  if (res.depositCents === null) throw new AppError('Montant de la caution à confirmer : renseignez-le pour continuer.');
  if (res.depositCents <= 0) throw new AppError('Aucune caution n’est prévue pour cette réservation.');
  return res.depositCents;
}

function assertNoActiveDeposit(db: Db, res: Reservation) {
  if (isDepositActive(depositView(currentDeposit(res, db.deposits), Date.now()))) {
    throw new AppError('Une caution est déjà en cours pour cette réservation.');
  }
}

function newDeposit(res: Reservation, method: DepositRecord['method'], amountCents: number, actor: string): DepositRecord {
  const now = Date.now();
  return {
    id: newId('dep'),
    reservationId: res.id,
    method,
    amountCents,
    status: 'requested',
    capturedCents: 0,
    providerSessionId: null,
    providerPaymentIntentId: null,
    tpeRef: null,
    last4: null,
    reconciled: true,
    authorizedAt: null,
    expiresAt: null,
    note: null,
    by: actor,
    createdAt: now,
    updatedAt: now,
  };
}

/** Demande une empreinte en ligne : le client la déposera depuis son lien de suivi. */
export async function requestDeposit(resId: string, amountCents: number | null, actor: string): Promise<void> {
  const provider = getProvider();
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (!['attente_validation', 'confirmee'].includes(res.status)) throw new AppError('La caution ne peut plus être demandée pour cette réservation.');
    assertNoActiveDeposit(db, res);
    const amount = resolveDepositAmount(res, amountCents);
    db.deposits.push(newDeposit(res, provider.name, amount, actor));
    audit(db, actor, 'caution.demande', res.number, euros(amount));
  });
}

export async function recordTpeDeposit(resId: string, input: { amountCents: number | null; tpeRef: string; last4: string }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (!['attente_validation', 'confirmee'].includes(res.status)) throw new AppError('La caution ne peut plus être prise pour cette réservation.');
    const cur = currentDeposit(res, db.deposits);
    const view = depositView(cur, Date.now());
    if (view === 'authorized') throw new AppError('Une caution est déjà autorisée pour cette réservation.');
    assertTpeRef(db, input.tpeRef, input.last4);
    const amount = resolveDepositAmount(res, input.amountCents);
    if (cur && (cur.status === 'requested' || cur.status === 'pending')) cur.status = 'canceled';
    const dep = newDeposit(res, 'tpe', amount, actor);
    dep.status = 'authorized';
    dep.tpeRef = input.tpeRef;
    dep.last4 = input.last4 || null;
    dep.reconciled = false;
    dep.authorizedAt = dep.createdAt;
    dep.expiresAt = dep.createdAt + db.settings.depositAuthValidityDays * DAY;
    db.deposits.push(dep);
    audit(db, actor, 'caution.tpe', res.number, `${euros(amount)} · ticket ${input.tpeRef}`);
  });
}

export async function captureDeposit(resId: string, amountCents: number, note: string, actor: string): Promise<void> {
  const db0 = (await getStore().read());
  const res0 = getRes(db0, resId);
  const dep0 = currentDeposit(res0, db0.deposits);
  if (!dep0 || depositView(dep0, Date.now()) !== 'authorized') throw new AppError('Aucune caution autorisée (ou empreinte expirée).');
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > dep0.amountCents) throw new AppError(`Le montant encaissé doit être compris entre 0,01 € et ${euros(dep0.amountCents)}.`);
  if (note.trim().length < 3) throw new AppError('Indiquez le motif de l’encaissement (dommage constaté, etc.).');
  if (dep0.method !== 'tpe') await getProvider().capture(dep0.providerPaymentIntentId, amountCents, `capture-${dep0.id}`);
  await getStore().tx((db) => {
    const dep = db.deposits.find((d) => d.id === dep0.id)!;
    dep.status = 'captured';
    dep.capturedCents = amountCents;
    dep.note = note.trim();
    dep.updatedAt = Date.now();
    // La somme retenue sur la caution est un vrai encaissement : elle réduit le reste dû (frais de retour, dommages).
    const now = Date.now();
    db.payments.push({
      id: newId('pay'),
      reservationId: res0.id,
      kind: 'payment',
      method: dep.method,
      amountCents,
      status: 'succeeded',
      providerSessionId: null,
      providerPaymentIntentId: dep.providerPaymentIntentId,
      providerRefundId: null,
      tpeRef: dep.tpeRef,
      last4: dep.last4,
      reconciled: true,
      refundOf: null,
      note: `Retenue sur la caution : ${dep.note}`,
      by: actor,
      createdAt: now,
      updatedAt: now,
    });
    audit(db, actor, 'caution.encaissement', res0.number, `${euros(amountCents)} sur ${euros(dep.amountCents)} · ${dep.note}`);
  });
}

export async function releaseDeposit(resId: string, actor: string): Promise<void> {
  const db0 = (await getStore().read());
  const res0 = getRes(db0, resId);
  const dep0 = currentDeposit(res0, db0.deposits);
  if (!dep0 || !['requested', 'pending', 'authorized'].includes(dep0.status)) throw new AppError('Aucune caution à libérer.');
  const expired = depositView(dep0, Date.now()) === 'expired';
  if (dep0.status === 'authorized' && dep0.method !== 'tpe') {
    try {
      await getProvider().cancel(dep0.providerPaymentIntentId, `release-${dep0.id}`);
    } catch (e) {
      if (!expired) throw e; // une empreinte expirée est déjà relâchée par la banque
    }
  }
  await getStore().tx((db) => {
    const dep = db.deposits.find((d) => d.id === dep0.id)!;
    dep.status = dep0.status === 'authorized' ? 'released' : 'canceled';
    dep.updatedAt = Date.now();
    audit(db, actor, dep.status === 'released' ? 'caution.liberation' : 'caution.annulation', res0.number, euros(dep.amountCents));
  });
}

// ───────────────────────── Remise et retour ─────────────────────────

export async function updateDossier(resId: string, input: { licenseChecked: boolean; idChecked: boolean }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (!['attente_validation', 'confirmee'].includes(res.status)) throw new AppError('Le dossier n’est plus modifiable.');
    const complete = input.licenseChecked && input.idChecked;
    res.dossier = { ...input, verifiedAt: complete ? Date.now() : null, verifiedBy: complete ? actor : null };
    audit(db, actor, 'dossier.controle', res.number, `permis ${input.licenseChecked ? 'vérifié' : 'non vérifié'}, identité ${input.idChecked ? 'vérifiée' : 'non vérifiée'}`);
  });
}

/** Fiche client complétée par l'agence (adresse, naissance, permis, pièce d'identité) pour le contrat. */
export async function updateCustomer(resId: string, input: Customer, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (res.status === 'cloturee') throw new AppError('Dossier clôturé : la fiche client n’est plus modifiable.');
    const customer: Customer = {
      name: clip(input.name, 120),
      email: clip(input.email, 200).toLowerCase(),
      phone: clip(input.phone, 30),
      licenseNumber: clip(input.licenseNumber, 40),
      address: clip(input.address, 300),
      birthDate: clip(input.birthDate, 10),
      birthPlace: clip(input.birthPlace, 120),
      licenseDate: clip(input.licenseDate, 10),
      licensePlace: clip(input.licensePlace, 120),
      idNumber: clip(input.idNumber, 60),
    };
    const normalized = normalizeCustomer(customer);
    // Valeurs inchangées : gardées telles quelles (même si elles datent d'avant les règles actuelles).
    for (const k of Object.keys(normalized) as (keyof Customer)[]) {
      if ((customer[k] ?? '') === (res.customer[k] ?? '')) (normalized as unknown as Record<string, unknown>)[k] = res.customer[k];
    }
    const error = validateCustomer(normalized, false, res.customer);
    if (error) throw new AppError(error);
    Object.assign(customer, normalized);
    for (const d of [customer.birthDate, customer.licenseDate]) if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new AppError('Date invalide.');
    res.customer = customer;
    audit(db, actor, 'client.fiche', res.number, 'fiche client mise à jour');
  });
}

/** Complète la fiche client (parcours de départ) sans toucher au nom, à l'e-mail ni au téléphone. */
export async function completeCustomer(resId: string, patch: Partial<Customer>, actor: string): Promise<void> {
  const cur = getRes(await getStore().read({ fresh: true }), resId).customer;
  const next: Customer = { ...cur };
  for (const k of ['licenseNumber', 'licenseDate', 'licensePlace', 'idNumber', 'address', 'birthDate', 'birthPlace'] as const) {
    if (typeof patch[k] === 'string') next[k] = patch[k]!.trim();
  }
  await updateCustomer(resId, next, actor);
}

export const DOCUMENT_KINDS: Record<DocumentKind, string> = { identite: 'Pièce d’identité', permis: 'Permis de conduire', justificatif: 'Justificatif de domicile', dommage: 'Photo de dommage', autre: 'Autre document' };
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;

/** Dépôt d'une pièce du dossier (espace privé). Le type réel du fichier est vérifié, pas seulement son nom. */
export async function addDocument(resId: string, input: { kind: DocumentKind; name: string; bytes: Uint8Array }, actor: string): Promise<void> {
  if (!(input.kind in DOCUMENT_KINDS)) throw new AppError('Type de document invalide.');
  if (!input.bytes.length) throw new AppError('Choisissez un fichier.');
  if (input.bytes.length > MAX_DOCUMENT_BYTES) throw new AppError('Fichier trop volumineux (4 Mo maximum).');
  const mime = sniffMime(input.bytes);
  if (!mime) throw new AppError('Format refusé : seuls les fichiers PDF, JPEG, PNG et WebP sont acceptés.');
  const before = getRes(await getStore().read(), resId);
  if (before.status === 'cloturee') throw new AppError('Dossier clôturé.');
  if ((before.documents?.length ?? 0) >= 24) throw new AppError('24 documents maximum par dossier.');
  const id = newId('doc');
  const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime];
  const doc: CustomerDocument = {
    id,
    kind: input.kind,
    name: input.name.replace(/[^\p{L}\p{N} .,'’()\-–—]/gu, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 120) || `document.${ext}`,
    mime,
    size: input.bytes.length,
    path: `${before.id}/${id}.${ext}`,
    uploadedAt: Date.now(),
    by: actor,
  };
  await putFile(doc.path, input.bytes, mime);
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    (res.documents ??= []).push(doc);
    audit(db, actor, 'document.depot', res.number, `${DOCUMENT_KINDS[doc.kind]} · ${doc.name}`);
  });
}

export async function removeDocument(resId: string, docId: string, actor: string): Promise<void> {
  const doc = await getStore().tx((db) => {
    const res = getRes(db, resId);
    const i = (res.documents ?? []).findIndex((d) => d.id === docId);
    if (i < 0) throw new AppError('Document introuvable.', 404);
    const [removed] = res.documents!.splice(i, 1);
    audit(db, actor, 'document.suppression', res.number, `${DOCUMENT_KINDS[removed.kind]} · ${removed.name}`);
    return removed;
  });
  await deleteFile(doc.path).catch(() => undefined);
}

/** L'agence atteste que le contrat imprimé a été signé par le client. */
export async function setContractSigned(resId: string, signed: boolean, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (!['attente_validation', 'confirmee'].includes(res.status)) throw new AppError('Le contrat ne peut plus être modifié après le départ.');
    res.contract = { ...res.contract, ...(signed ? { signedAt: Date.now(), signedBy: actor } : { signedAt: null, signedBy: null }) };
    if (!signed && res.contract.fields) {
      // Signature annulée : les deux signatures tracées à l'écran sont effacées, sinon le prochain enregistrement re-signerait le contrat.
      const { sig_loueur: _a, sig_locataire: _b, ...rest } = res.contract.fields;
      res.contract.fields = rest;
      res.contract.filledAt = Date.now();
    }
    audit(db, actor, signed ? 'contrat.signe' : 'contrat.signature_annulee', res.number);
  });
}

/**
 * Un champ du contrat est-il encore modifiable ?
 * - état des lieux de retour et décompte : oui, jusqu'à la clôture ;
 * - état des lieux de départ : oui, tant que le véhicule n'est pas parti ;
 * - tout le reste (première feuille du contrat) : oui, tant que le contrat n'est pas signé.
 */
function contractFieldOpen(key: string, res: Reservation, signed: boolean): boolean {
  if (/^(ret_|sig_ret_|cb_ret_|dc_)/.test(key)) return res.status !== 'cloturee';
  if (/^(dep_|sig_dep_|cb_dep_)/.test(key)) return !res.departure;
  return !signed;
}

/**
 * Contrat rempli à l'écran : enregistre les champs complétés, les cases cochées et les signatures.
 * - `present` liste les champs affichés par le formulaire : ceux-là sont remplacés (une case décochée ou un champ vidé
 *   disparaît) ; les champs enregistrés mais non affichés cette fois-ci sont conservés.
 * - `rev` est la version que la page avait chargée : un onglet resté ouvert ne peut pas écraser une version plus récente.
 * - Une fois le contrat signé, seuls les états des lieux et le décompte restent modifiables (voir contractFieldOpen).
 * - Quand le loueur et le locataire ont tous deux signé, le contrat est marqué comme signé.
 */
export async function saveContractFields(resId: string, input: Record<string, string>, actor: string, opts: { present?: string[]; rev?: number | null } = {}): Promise<{ signed: boolean }> {
  const posted: Record<string, string> = {};
  for (const [key, raw] of Object.entries(input)) {
    if (!/^[a-z0-9_]{1,48}$/.test(key)) continue;
    const value = raw.trim();
    if (!value) continue;
    if (key.startsWith('sig_')) {
      // Tracé de signature : uniquement des segments « M x y » / « L x y ».
      if (value.length > 12_000 || !/^[ML0-9. ]+$/.test(value)) throw new AppError('Signature illisible : effacez-la et recommencez.');
      posted[key] = value;
    } else posted[key] = value.slice(0, key.endsWith('_obs') ? 1000 : 200);
  }
  const shownKeys = new Set([...Object.keys(input), ...(opts.present ?? [])].filter((k) => /^[a-z0-9_]{1,48}$/.test(k)));
  return getStore().tx((db) => {
    const res = getRes(db, resId);
    if (['annulee', 'refusee', 'attente_paiement'].includes(res.status)) throw new AppError('Cette réservation n’a pas de contrat à remplir.');
    const before = res.contract?.fields ?? {};
    if (opts.rev !== undefined && (opts.rev ?? 0) !== (res.contract?.filledAt ?? 0)) throw new AppError('Le contrat a été modifié depuis l’ouverture de cette page. Rechargez-la avant d’enregistrer, pour ne rien écraser.');
    const wasSigned = !!res.contract?.signedAt;
    const fields: Record<string, string> = {};
    // Conservés : les champs non affichés cette fois-ci et ceux qui ne sont plus modifiables.
    for (const [k, v] of Object.entries(before)) if (!shownKeys.has(k) || !contractFieldOpen(k, res, wasSigned)) fields[k] = v;
    for (const [k, v] of Object.entries(posted)) if (contractFieldOpen(k, res, wasSigned)) fields[k] = v;
    if (Object.keys(fields).length > 200) throw new AppError('Trop de champs dans le contrat.');
    const now = Date.now();
    res.contract = { signedAt: res.contract?.signedAt ?? null, signedBy: res.contract?.signedBy ?? null, fields, filledAt: now, filledBy: actor };
    if (!wasSigned && fields.sig_loueur && fields.sig_locataire && ['attente_validation', 'confirmee'].includes(res.status)) {
      res.contract.signedAt = now;
      res.contract.signedBy = actor;
      audit(db, actor, 'contrat.signe', `${res.number} (signature à l’écran)`);
    }
    audit(db, actor, 'contrat.rempli', res.number);
    return { signed: !!res.contract.signedAt };
  });
}

function assertKmFuel(km: number, fuel: string) {
  if (!Number.isInteger(km) || km < 0 || km > 2_000_000) throw new AppError('Kilométrage invalide.');
  if (!fuel.trim()) throw new AppError('Indiquez le niveau de carburant.');
}

/**
 * E-mail « réservation confirmée » au client. L'envoi se fait hors transaction (il peut prendre quelques secondes),
 * puis le résultat est noté dans le dossier. Un échec n'annule jamais la validation : l'agence le voit et peut renvoyer.
 */
export async function sendConfirmationMail(resId: string, actor: string): Promise<MailResult & { to: string }> {
  const db = await getStore().read({ fresh: true });
  const res = getRes(db, resId);
  if (!['confirmee', 'en_cours', 'terminee', 'cloturee'].includes(res.status)) throw new AppError('La réservation n’est pas confirmée : aucun e-mail de confirmation à envoyer.');
  const to = res.customer.email;
  const mail = confirmationEmail(db, res);
  const result = await sendMail({ to, ...mail, replyTo: db.settings.agency.email });
  await getStore().tx((d) => {
    const r = getRes(d, resId);
    r.mails = [...(r.mails ?? []), { kind: 'confirmation' as const, at: Date.now(), to, ok: result.ok, error: result.error, by: actor }].slice(-20);
    audit(d, actor, result.ok ? 'mail.confirmation' : 'mail.echec', r.number, result.ok ? to : `${to} · ${result.error}`);
  });
  return { ...result, to };
}

/** L'agence décide qu'aucune caution n'est demandée pour cette location (décision explicite, tracée). */
export async function waiveDeposit(resId: string, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (!['attente_validation', 'confirmee'].includes(res.status)) throw new AppError('La caution ne peut plus être modifiée pour cette réservation.');
    const cur = currentDeposit(res, db.deposits);
    if (depositView(cur, Date.now()) === 'authorized') throw new AppError('Une caution est déjà autorisée : libérez-la depuis la fiche si elle n’est plus nécessaire.');
    if (cur && (cur.status === 'requested' || cur.status === 'pending')) cur.status = 'canceled';
    res.depositCents = 0;
    audit(db, actor, 'caution.aucune', res.number, 'Aucune caution pour cette location (décision de l’agence)');
  });
}

/** Le véhicule est-il encore dehors avec un autre client ? (location en cours, pas encore rendue) */
export function vehicleStillOut(db: Db, res: Reservation): Reservation | null {
  return db.reservations.find((r) => r.id !== res.id && r.vehicleId === res.vehicleId && r.status === 'en_cours' && !r.return) ?? null;
}

export async function recordDeparture(resId: string, input: { km: number; fuel: string }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (res.status !== 'confirmee') throw new AppError('Le départ n’est possible que pour une réservation confirmée.');
    const blockers = departureBlockers(res, db.payments, db.deposits, Date.now());
    if (blockers.length) throw new AppError(`Départ refusé. ${blockers.join(' ')}`);
    const out = vehicleStillOut(db, res);
    if (out) throw new AppError(`Départ refusé. Le véhicule n’est pas encore rentré : enregistrez d’abord le retour de la location ${out.number} (${out.customer.name}).`);
    assertKmFuel(input.km, input.fuel);
    res.departure = { atUtc: Date.now(), km: input.km, fuel: input.fuel.trim(), by: actor };
    pushStatus(res, 'en_cours', actor);
    audit(db, actor, 'reservation.depart', res.number, `${input.km} km · carburant ${input.fuel}`);
  });
}

/** Jours de retard à la restitution : tranches de 24 h entamées au-delà de la durée prévue (une marge d'une heure est tolérée). */
export { lateDays } from './lateness';

export interface ReturnCharges {
  /** Jours de retard affichés au client et signés au décompte (0 = non facturé). Jamais plus que le retard réel. */
  lateDays?: number;
  fuelCents?: number;
  otherCents?: number;
  otherLabel?: string;
}

/**
 * Retour du véhicule. Les frais constatés (kilomètres supplémentaires, jours de retard, carburant manquant, autres frais)
 * s'ajoutent au prix de la location : le reste dû apparaît sur la fiche et sur le suivi du client, et la clôture
 * reste impossible tant qu'il n'est pas réglé. Les kilomètres et les jours de retard sont calculés ici, pas par l'écran.
 */
export async function recordReturn(resId: string, input: { km: number; fuel: string; notes: string; charges?: ReturnCharges }, actor: string): Promise<{ addedCents: number }> {
  return getStore().tx((db) => {
    const res = getRes(db, resId);
    if (res.status !== 'en_cours' || !res.departure) throw new AppError('Le retour n’est possible que pour une location en cours.');
    assertKmFuel(input.km, input.fuel);
    if (input.km < res.departure.km) throw new AppError('Le kilométrage de retour est inférieur à celui du départ.');
    const now = Date.now();
    let chargedLateDays = 0;
    const added: QuoteLine[] = [];
    const add = (id: string, label: string, cents: number) => {
      if (!Number.isInteger(cents) || cents < 0 || cents > 2_000_000) throw new AppError(`${label} : montant invalide.`);
      if (cents > 0) added.push({ optionId: id, label, mode: 'forfait', unitCents: cents, totalCents: cents });
    };
    if (input.charges) {
      const c = input.charges;
      const extraKm = res.quote.includedKm === null ? 0 : Math.max(0, input.km - res.departure.km - res.quote.includedKm);
      if (extraKm > 0 && res.quote.extraKmCents !== null) add('retour_km', `Kilomètres supplémentaires (${extraKm} km)`, extraKm * res.quote.extraKmCents);
      // On facture ce que le client a vu et signé, jamais plus que le retard réel au moment de l'enregistrement.
      const late = Math.min(Math.max(0, Math.floor(c.lateDays ?? 0)), lateDays(res, now));
      if (late > 0) chargedLateDays = late;
      if (late > 0) add('retour_retard', `Retard à la restitution (${late} jour${late > 1 ? 's' : ''})`, late * lateDayCents(res.quote));
      add('retour_carburant', 'Carburant manquant', c.fuelCents ?? 0);
      add('retour_autres', (c.otherLabel ?? '').trim().slice(0, 80) || 'Autres frais', c.otherCents ?? 0);
    }
    const addedCents = added.reduce((sum, l) => sum + l.totalCents, 0);
    if (added.length) {
      const lines = [...res.quote.lines.filter((l) => !added.some((n) => n.optionId === l.optionId)), ...added];
      const optionsCents = lines.reduce((sum, l) => sum + l.totalCents, 0);
      res.quote = { ...res.quote, lines, optionsCents, totalCents: res.quote.rentalCents + optionsCents };
    }
    // Retard noté dans le dossier, qu'il soit facturé ou non.
    const lateMs = Math.max(0, now - res.endUtc);
    const pun = punctuality({ lateMs });
    const lateText = pun.late ? `rendu avec ${fmtDuration(lateMs)} de retard${chargedLateDays ? ` (${chargedLateDays} jour${chargedLateDays > 1 ? 's' : ''} facturé${chargedLateDays > 1 ? 's' : ''})` : ' (non facturé)'}` : pun.text.charAt(0).toLowerCase() + pun.text.slice(1);
    res.return = { atUtc: now, km: input.km, fuel: input.fuel.trim(), notes: input.notes.trim().slice(0, 2000), by: actor, lateMs, lateDaysCharged: chargedLateDays };
    pushStatus(res, 'terminee', actor, `${lateText.charAt(0).toUpperCase()}${lateText.slice(1)}${addedCents ? ` · frais de retour : ${euros(addedCents)}` : ''}`);
    audit(db, actor, 'reservation.retour', res.number, `${input.km} km · carburant ${input.fuel} · ${lateText}${addedCents ? ` · frais ${euros(addedCents)}` : ''}`);
    return { addedCents };
  });
}

export async function closeReservation(resId: string, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const res = getRes(db, resId);
    if (res.status !== 'terminee') throw new AppError('Seule une location rendue peut être clôturée.');
    const t = computeTotals(res, db.payments);
    if (t.dueCents > 0) throw new AppError(`Clôture impossible : il reste ${euros(t.dueCents)} à régler.`);
    const view = depositView(currentDeposit(res, db.deposits), Date.now());
    if (view === 'authorized' || view === 'pending' || view === 'requested') throw new AppError('Clôture impossible : libérez ou encaissez d’abord la caution.');
    res.closedAt = Date.now();
    pushStatus(res, 'cloturee', actor);
    audit(db, actor, 'reservation.cloture', res.number);
  });
}

// ───────────────────────── Véhicules ─────────────────────────

export type VehicleInput = Omit<Vehicle, 'id' | 'status' | 'photos' | 'createdAt'>;
const CATEGORIES: VehicleCategory[] = ['fourgon', 'caisse_hayon', 'camion', 'remorque'];

function assertVehicleInput(v: VehicleInput) {
  if (v.name.trim().length < 2) throw new AppError('Nom du véhicule obligatoire.');
  if (!CATEGORIES.includes(v.category)) throw new AppError('Catégorie invalide.');
  for (const [label, n] of [
    ['Prix par jour', v.pricePerDayCents],
    ['Caution', v.depositCents],
    ['Kilométrage inclus', v.includedKmPerDay],
    ['Prix du km supplémentaire', v.extraKmCents],
    ['Places', v.seats],
    ['Charge utile', v.payloadKg],
  ] as const) {
    if (n !== null && (!Number.isInteger(n) || n < 0)) throw new AppError(`${label} : valeur invalide.`);
  }
  if (v.volumeM3 !== null && (!Number.isFinite(v.volumeM3) || v.volumeM3 < 0)) throw new AppError('Volume invalide.');
}

/**
 * Ce qui manque pour pouvoir publier un véhicule.
 * Un véhicule confirmé peut être présenté sans tarif : il s'affiche alors « tarif sur demande »
 * et n'est pas réservable en ligne tant que l'agence n'a pas fixé son prix.
 */
export function publishBlockers(v: Vehicle): string[] {
  const out: string[] = [];
  if (!v.confirmed) out.push('véhicule non confirmé comme faisant partie du parc');
  if (!v.description) out.push('description manquante');
  return out;
}

export async function createVehicle(id: string, input: VehicleInput, actor: string): Promise<void> {
  await getStore().tx((db) => {
    if (!/^[A-Z]{1,3}\d{2,4}$/.test(id)) throw new AppError('Code invalide (ex. U08, R02).');
    if (db.vehicles.some((v) => v.id === id)) throw new AppError('Ce code est déjà utilisé.', 409);
    assertVehicleInput(input);
    db.vehicles.push({ ...input, name: input.name.trim(), id, status: 'brouillon', photos: [], createdAt: Date.now() });
    audit(db, actor, 'vehicule.creation', id, input.name);
  });
}

export async function updateVehicle(id: string, input: VehicleInput, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const v = db.vehicles.find((x) => x.id === id);
    if (!v) throw new AppError('Véhicule introuvable.', 404);
    assertVehicleInput(input);
    Object.assign(v, input, { name: input.name.trim() });
    // Un véhicule publié qui ne remplit plus les conditions repasse en brouillon.
    if (v.status === 'publie' && publishBlockers(v).length) v.status = 'brouillon';
    audit(db, actor, 'vehicule.modification', id, v.name);
  });
}

export async function setVehiclePublished(id: string, published: boolean, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const v = db.vehicles.find((x) => x.id === id);
    if (!v) throw new AppError('Véhicule introuvable.', 404);
    if (published) {
      const missing = publishBlockers(v);
      if (missing.length) throw new AppError(`Publication refusée : ${missing.join(', ')}.`);
    }
    v.status = published ? 'publie' : 'brouillon';
    audit(db, actor, published ? 'vehicule.publication' : 'vehicule.depublication', id, v.name);
  });
}

export function isAllowedPhotoUrl(url: string): boolean {
  return /^\/vehicles\/[\w.-]+\.(jpe?g|png|webp)$/i.test(url) || /^https:\/\/upload\.wikimedia\.org\/[^\s"'<>]+\.(jpe?g|png|webp)$/i.test(url);
}

export async function addVehiclePhoto(id: string, photo: Photo, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const v = db.vehicles.find((x) => x.id === id);
    if (!v) throw new AppError('Véhicule introuvable.', 404);
    if (!isAllowedPhotoUrl(photo.url)) throw new AppError('Adresse refusée : seule une image de upload.wikimedia.org (ou du dossier /vehicles/) est acceptée.');
    if (!photo.credit.trim() || !photo.license.trim()) throw new AppError('Le crédit et la licence de la photo sont obligatoires.');
    if (photo.sourceUrl && !/^https:\/\/commons\.wikimedia\.org\//.test(photo.sourceUrl)) throw new AppError('La page source doit être sur commons.wikimedia.org.');
    if (v.photos.length >= 12) throw new AppError('12 photos maximum par véhicule.');
    v.photos.push({ url: photo.url, credit: photo.credit.trim(), license: photo.license.trim(), sourceUrl: photo.sourceUrl || null });
    audit(db, actor, 'vehicule.photo.ajout', id, photo.url);
  });
}

export async function changeVehiclePhoto(id: string, index: number, op: 'delete' | 'up' | 'down', actor: string): Promise<void> {
  await getStore().tx((db) => {
    const v = db.vehicles.find((x) => x.id === id);
    if (!v || !v.photos[index]) throw new AppError('Photo introuvable.', 404);
    if (op === 'delete') v.photos.splice(index, 1);
    else {
      const j = op === 'up' ? index - 1 : index + 1;
      if (j < 0 || j >= v.photos.length) return;
      [v.photos[index], v.photos[j]] = [v.photos[j], v.photos[index]];
    }
    audit(db, actor, `vehicule.photo.${op === 'delete' ? 'suppression' : 'ordre'}`, id);
  });
}

// ───────────────────────── Planning ─────────────────────────

export async function addBlock(input: { vehicleId: string; startUtc: number | null; endUtc: number | null; reason: string }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    if (!db.vehicles.some((v) => v.id === input.vehicleId)) throw new AppError('Véhicule introuvable.', 404);
    if (input.startUtc === null || input.endUtc === null || input.endUtc <= input.startUtc) throw new AppError('Période invalide.');
    if (input.reason.trim().length < 2) throw new AppError('Indiquez le motif du blocage.');
    const conflicts = findConflicts({ vehicleId: input.vehicleId, startUtc: input.startUtc, endUtc: input.endUtc, prepMinutes: 0, reservations: db.reservations, blocks: [] });
    if (conflicts.length) throw new AppError(`Blocage impossible : réservation ${conflicts.map((c) => c.label).join(', ')} sur cette période.`, 409);
    db.blocks.push({ id: newId('blk'), vehicleId: input.vehicleId, startUtc: input.startUtc, endUtc: input.endUtc, reason: input.reason.trim(), by: actor, createdAt: Date.now() });
    audit(db, actor, 'planning.blocage', input.vehicleId, `${fmtDateTime(input.startUtc)} → ${fmtDateTime(input.endUtc)} · ${input.reason}`);
  });
}

export async function removeBlock(id: string, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const i = db.blocks.findIndex((b) => b.id === id);
    if (i < 0) throw new AppError('Blocage introuvable.', 404);
    const [b] = db.blocks.splice(i, 1);
    audit(db, actor, 'planning.deblocage', b.vehicleId, b.reason);
  });
}

// ───────────────────────── Paramètres, options, utilisateurs ─────────────────────────

export async function updateSettings(patch: Omit<Settings, 'agency'> & { agency: Settings['agency'] }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    if (!['integral', 'acompte'].includes(patch.paymentMode)) throw new AppError('Mode de paiement invalide.');
    if (!Number.isInteger(patch.advancePercent) || patch.advancePercent < 5 || patch.advancePercent > 95) throw new AppError('Le pourcentage d’acompte doit être compris entre 5 et 95.');
    if (!Number.isInteger(patch.depositAuthLeadDays) || patch.depositAuthLeadDays < 0 || patch.depositAuthLeadDays > 30) throw new AppError('Délai d’empreinte invalide.');
    if (!Number.isInteger(patch.depositAuthValidityDays) || patch.depositAuthValidityDays < 1 || patch.depositAuthValidityDays > 30) throw new AppError('Validité d’empreinte invalide.');
    if (!Number.isInteger(patch.prepMinutes) || patch.prepMinutes < 0 || patch.prepMinutes > 1440) throw new AppError('Temps de préparation invalide.');
    if (!patch.agency.name.trim() || !patch.agency.address.trim() || !patch.agency.city.trim()) throw new AppError('Nom et adresse de l’agence obligatoires.');
    if (patch.agency.email && !EMAIL_RE.test(patch.agency.email)) throw new AppError('E-mail de l’agence invalide.');
    db.settings = patch;
    audit(db, actor, 'parametres.modification', 'agence');
  });
}

export async function saveOption(input: { id: string | null; label: string; priceCents: number | null; mode: 'jour' | 'forfait'; active: boolean }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    if (input.label.trim().length < 2) throw new AppError('Libellé obligatoire.');
    if (input.priceCents !== null && (!Number.isInteger(input.priceCents) || input.priceCents < 0)) throw new AppError('Prix invalide.');
    if (input.active && input.priceCents === null) throw new AppError('Une option sans tarif ne peut pas être proposée aux clients.');
    const data = { label: input.label.trim(), priceCents: input.priceCents, mode: input.mode, active: input.active };
    const existing = input.id ? db.options.find((o) => o.id === input.id) : null;
    if (input.id && !existing) throw new AppError('Option introuvable.', 404);
    if (existing) Object.assign(existing, data);
    else db.options.push({ id: newId('opt'), ...data });
    audit(db, actor, existing ? 'option.modification' : 'option.creation', data.label, data.priceCents === null ? 'tarif à définir' : euros(data.priceCents));
  });
}

function assertPassword(pw: string) {
  if (pw.length < 12) throw new AppError('Le mot de passe doit contenir au moins 12 caractères.');
}

export async function createUser(input: { email: string; name: string; role: Role; password: string }, actor: string): Promise<void> {
  await getStore().tx((db) => {
    const email = input.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new AppError('E-mail invalide.');
    if (db.users.some((u) => u.email === email)) throw new AppError('Un utilisateur existe déjà avec cet e-mail.', 409);
    if (!ROLES.includes(input.role)) throw new AppError('Rôle invalide.');
    if (input.name.trim().length < 2) throw new AppError('Nom obligatoire.');
    assertPassword(input.password);
    const { hash, salt } = hashPassword(input.password);
    db.users.push({ id: newId('usr'), email, name: input.name.trim(), role: input.role, passwordHash: hash, salt, active: true, createdAt: Date.now() });
    audit(db, actor, 'utilisateur.creation', email, input.role);
  });
}

export async function updateUser(id: string, input: { role: Role; active: boolean }, actor: User): Promise<void> {
  await getStore().tx((db) => {
    const u = db.users.find((x) => x.id === id);
    if (!u) throw new AppError('Utilisateur introuvable.', 404);
    if (!ROLES.includes(input.role)) throw new AppError('Rôle invalide.');
    if (u.id === actor.id && (!input.active || input.role !== 'admin')) throw new AppError('Vous ne pouvez pas retirer vos propres droits.');
    const losesAdmin = u.role === 'admin' && u.active && (input.role !== 'admin' || !input.active);
    if (losesAdmin && db.users.filter((x) => x.role === 'admin' && x.active).length <= 1) throw new AppError('Il doit rester au moins un administrateur actif.');
    u.role = input.role;
    u.active = input.active;
    if (!u.active) db.sessions = db.sessions.filter((s) => s.userId !== u.id);
    audit(db, actor.email, 'utilisateur.modification', u.email, `${input.role} · ${input.active ? 'actif' : 'désactivé'}`);
  });
}

export async function changePassword(userId: string, current: string, next: string, keepSessionHash: string | null): Promise<void> {
  await getStore().tx((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u || !verifyPassword(current, u.passwordHash, u.salt)) throw new AppError('Mot de passe actuel incorrect.');
    assertPassword(next);
    const { hash, salt } = hashPassword(next);
    u.passwordHash = hash;
    u.salt = salt;
    // Les autres sessions de ce compte sont fermées.
    db.sessions = db.sessions.filter((s) => s.userId !== u.id || s.idHash === keepSessionHash);
    audit(db, u.email, 'utilisateur.mot_de_passe', u.email);
  });
}

// ───────────────────────── Demandes « avec chauffeur » ─────────────────────────

export async function createDriverRequest(input: { name: string; email: string; phone: string; dateUtc: number | null; from: string; to: string; need: string }): Promise<void> {
  await getStore().tx((db) => {
    const customerError = validateCustomer({ name: input.name.trim(), email: input.email.trim(), phone: input.phone.trim(), licenseNumber: '' }, false);
    if (customerError) throw new AppError(customerError);
    if (input.need.trim().length < 10) throw new AppError('Décrivez votre besoin en quelques mots.');
    if (input.need.length > 2000 || input.from.length > 200 || input.to.length > 200) throw new AppError('Texte trop long.');
    const recent = db.driverRequests.filter((r) => r.createdAt > Date.now() - HOUR).length;
    if (recent >= 30) throw new AppError('Trop de demandes en ce moment. Réessayez plus tard.', 429);
    db.driverRequests.push({
      id: newId('drv'),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      dateUtc: input.dateUtc,
      from: input.from.trim(),
      to: input.to.trim(),
      need: input.need.trim(),
      status: 'nouvelle',
      createdAt: Date.now(),
    });
  });
}

export async function markDriverRequest(id: string, status: 'nouvelle' | 'traitee', actor: string): Promise<void> {
  await getStore().tx((db) => {
    const r = db.driverRequests.find((x) => x.id === id);
    if (!r) throw new AppError('Demande introuvable.', 404);
    r.status = status;
    audit(db, actor, 'chauffeur.demande', r.name, status);
  });
}

export { ProviderError };
