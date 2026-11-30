import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Base temporaire et mode démo (simulation) : aucun appel réseau.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'illico-test-'));
process.env.APP_MODE = 'demo';
delete process.env.STRIPE_SECRET_KEY;

import { getStore } from '../src/lib/db';
import * as svc from '../src/lib/services';
import { computeTotals, currentDeposit, departureBlockers, depositView } from '../src/lib/finance';
import { normalizeStripeEvent, signStripePayload, verifyStripeSignature } from '../src/lib/payments/stripe';
import { configErrors, paymentProviderName } from '../src/lib/config';
import { DAY, HOUR } from '../src/lib/time';
import { AppError } from '../src/lib/types';

const ACTOR = 'test@agence';
let slot = 0;

function book(vehicleId = 'U01', key: string | null = null) {
  slot += 1;
  const startUtc = Date.now() + DAY + slot * 3 * DAY;
  return svc.createReservation({
    vehicleId,
    startUtc,
    endUtc: startUtc + 2 * DAY,
    optionIds: [],
    customer: { name: 'Camille Martin', email: 'camille@example.org', phone: '06 00 00 00 00', licenseNumber: '12AB34567' },
    idempotencyKey: key,
    source: 'web',
    actor: 'client',
  });
}

const simId = (url: string) => url.split('/').pop()!;
const fresh = (id: string) => getStore().read().reservations.find((r) => r.id === id)!;

test('parcours complet : réservation → paiement → caution → départ → retour → clôture', async () => {
  const res = book();
  assert.match(res.number, /^IS-\d{4}-\d{4}$/);
  assert.equal(res.status, 'attente_validation');
  assert.equal(res.depositCents, null); // caution inconnue : jamais 0
  assert.equal(res.quote.totalCents, 16000);

  svc.setReservationStatus(res.id, 'confirmee', ACTOR);

  // Paiement en ligne (simulation) : rien n'est payé tant que l'événement n'est pas appliqué.
  const payUrl = await svc.startOnlinePayment(res.token);
  assert.equal(computeTotals(fresh(res.id), getStore().read().payments).paidGrossCents, 0);
  svc.completeSimulation(simId(payUrl), 'success');
  svc.completeSimulation(simId(payUrl), 'success'); // rejouer ne compte pas deux fois
  let db = getStore().read();
  assert.equal(computeTotals(fresh(res.id), db.payments).dueCents, 0);
  assert.equal(db.payments.filter((p) => p.status === 'succeeded').length, 1);

  // Départ refusé : caution et dossier manquants.
  assert.throws(() => svc.recordDeparture(res.id, { km: 1000, fuel: 'Plein' }, ACTOR), /Départ refusé/);
  assert.throws(() => svc.requestDeposit(res.id, null, ACTOR), /à confirmer/);

  // L'agence fixe le montant et demande l'empreinte ; trop tôt pour la déposer (départ dans > 2 jours).
  svc.requestDeposit(res.id, 80000, ACTOR);
  await assert.rejects(svc.startDepositCheckout(res.token), /à partir du/);
  getStore().tx((d) => {
    const r = d.reservations.find((x) => x.id === res.id)!;
    r.startUtc = Date.now() + 6 * HOUR;
    r.endUtc = r.startUtc + 2 * DAY;
  });
  const depUrl = await svc.startDepositCheckout(res.token);
  svc.completeSimulation(simId(depUrl), 'success');
  db = getStore().read();
  assert.equal(depositView(currentDeposit(fresh(res.id), db.deposits), Date.now()), 'authorized');
  // Une caution n'est jamais du chiffre d'affaires.
  assert.equal(computeTotals(fresh(res.id), db.payments).paidGrossCents, 16000);

  svc.updateDossier(res.id, { licenseChecked: true, idChecked: true }, ACTOR);
  assert.deepEqual(departureBlockers(fresh(res.id), db.payments, db.deposits, Date.now()), []);

  // Une empreinte expirée bloque de nouveau le départ.
  const later = Date.now() + 7 * DAY;
  assert.equal(depositView(currentDeposit(fresh(res.id), db.deposits), later), 'expired');
  assert.equal(departureBlockers(fresh(res.id), db.payments, db.deposits, later).length, 1);

  svc.recordDeparture(res.id, { km: 1000, fuel: 'Plein' }, ACTOR);
  assert.equal(fresh(res.id).status, 'en_cours');
  assert.throws(() => svc.recordReturn(res.id, { km: 900, fuel: 'Plein', notes: '' }, ACTOR), /inférieur/);
  svc.recordReturn(res.id, { km: 1240, fuel: 'Plein', notes: 'RAS' }, ACTOR);

  // Clôture refusée tant que l'empreinte est active.
  assert.throws(() => svc.closeReservation(res.id, ACTOR), /caution/);
  await svc.releaseDeposit(res.id, ACTOR);

  // Un remboursement partiel ne fait pas réapparaître un reste à payer.
  const payment = getStore().read().payments.find((p) => p.reservationId === res.id && p.kind === 'payment')!;
  await svc.refundPayment(res.id, { paymentId: payment.id, amountCents: 2000, note: 'Geste commercial' }, ACTOR);
  await assert.rejects(svc.refundPayment(res.id, { paymentId: payment.id, amountCents: 15000, note: '' }, ACTOR), /remboursable/);
  const t = computeTotals(fresh(res.id), getStore().read().payments);
  assert.deepEqual([t.paidGrossCents, t.refundedCents, t.netCents, t.dueCents], [16000, 2000, 14000, 0]);

  svc.closeReservation(res.id, ACTOR);
  assert.equal(fresh(res.id).status, 'cloturee');
  const actions = getStore().read().audit.map((a) => a.action);
  for (const a of ['reservation.creation', 'paiement.recu', 'caution.demande', 'caution.autorisee', 'reservation.depart', 'caution.liberation', 'paiement.remboursement', 'reservation.cloture']) {
    assert.ok(actions.includes(a), `audit : ${a}`);
  }
});

test('pas de double réservation, idempotence, brouillons non réservables', () => {
  const key = 'idem-key-123456';
  const a = book('U02', key);
  const again = svc.createReservation({ ...{ vehicleId: 'U02', startUtc: a.startUtc, endUtc: a.endUtc, optionIds: [], customer: a.customer, source: 'web' as const, actor: 'client' }, idempotencyKey: key });
  assert.equal(again.id, a.id); // double clic : même réservation
  assert.throws(
    () => svc.createReservation({ vehicleId: 'U02', startUtc: a.startUtc + HOUR, endUtc: a.endUtc + HOUR, optionIds: [], customer: a.customer, idempotencyKey: null, source: 'web', actor: 'client' }),
    (e: unknown) => e instanceof AppError && e.status === 409,
  );
  // Véhicule proposé (brouillon) : ni réservable ni publiable tant qu'il n'est pas confirmé.
  assert.throws(() => book('U03'), /pas réservable/);
  assert.throws(() => svc.setVehiclePublished('U03', true, ACTOR), /Publication refusée/);
  assert.equal(svc.findByToken(getStore().read(), 'x'.repeat(48)), null);
});

test('TPE : paiement à rapprocher, doublon de référence refusé, carte jamais stockée', () => {
  const res = book();
  svc.recordTpePayment(res.id, { amountCents: 6000, tpeRef: 'TK-0001', last4: '4242' }, ACTOR);
  assert.throws(() => svc.recordTpePayment(res.id, { amountCents: 1000, tpeRef: 'TK-0001', last4: '' }, ACTOR), (e: unknown) => e instanceof AppError && e.status === 409);
  assert.throws(() => svc.recordTpeDeposit(res.id, { amountCents: 50000, tpeRef: 'TK-0001', last4: '' }, ACTOR), /déjà enregistrée/);
  assert.throws(() => svc.recordTpePayment(res.id, { amountCents: 1000, tpeRef: 'TK-0002', last4: '4242424242424242' }, ACTOR), /4 derniers chiffres/);
  assert.throws(() => svc.recordTpePayment(res.id, { amountCents: 999999, tpeRef: 'TK-0003', last4: '' }, ACTOR), /reste dû/);
  const rec = getStore().read().payments.find((p) => p.tpeRef === 'TK-0001')!;
  assert.equal(rec.reconciled, false);
  svc.reconcileRecord(rec.id, ACTOR);
  assert.equal(getStore().read().payments.find((p) => p.id === rec.id)!.reconciled, true);
  assert.equal(computeTotals(fresh(res.id), getStore().read().payments).dueCents, 10000);
});

test('webhook : signature vérifiée, événements dédoublonnés et normalisés', () => {
  const secret = 'whsec_test';
  const payload = JSON.stringify({ id: 'evt_1', type: 'payment_intent.succeeded', data: { object: { id: 'pi_1', amount_received: 16000, metadata: { recordId: 'pay_x' } } } });
  const now = Date.now();
  const good = signStripePayload(payload, secret, Math.floor(now / 1000));
  assert.equal(verifyStripeSignature(payload, good, secret, now), true);
  assert.equal(verifyStripeSignature(payload, good, 'whsec_autre', now), false);
  assert.equal(verifyStripeSignature(payload + ' ', good, secret, now), false);
  assert.equal(verifyStripeSignature(payload, null, secret, now), false);
  assert.equal(verifyStripeSignature(payload, 't=1,v1=abc', secret, now), false);
  assert.equal(verifyStripeSignature(payload, good, secret, now + 6 * 60_000), false); // tolérance : 5 min

  const evt = normalizeStripeEvent(JSON.parse(payload))!;
  assert.deepEqual([evt.type, evt.recordId, evt.amountCents], ['succeeded', 'pay_x', 16000]);
  const dep = normalizeStripeEvent({ id: 'evt_2', type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_intent: 'pi_2', payment_status: 'unpaid', amount_total: 80000, metadata: { recordId: 'dep_x', kind: 'deposit' } } } })!;
  assert.equal(dep.type, 'authorized');
  assert.equal(normalizeStripeEvent({ id: 'evt_3', type: 'customer.created', data: { object: {} } }), null);
  assert.equal(svc.applyPaymentEvent({ id: 'evt_inconnu', type: 'succeeded', recordId: 'pay_inexistant' }), 'ignored');
  assert.equal(svc.applyPaymentEvent({ id: 'evt_inconnu', type: 'succeeded', recordId: 'pay_inexistant' }), 'duplicate');
});

test('paiement reçu après annulation : enregistré, avec une alerte', async () => {
  const res = book();
  const url = await svc.startOnlinePayment(res.token);
  svc.setReservationStatus(res.id, 'annulee', ACTOR);
  await assert.rejects(svc.startOnlinePayment(res.token), /Aucun paiement/);
  svc.completeSimulation(simId(url), 'success');
  const db = getStore().read();
  assert.equal(computeTotals(fresh(res.id), db.payments).paidGrossCents, 16000); // jamais perdu en silence
  const alerts = db.alerts.filter((a) => a.reservationId === res.id);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].type, 'paiement_apres_annulation');
  // L'annulation a libéré le créneau.
  assert.doesNotThrow(() => svc.createReservation({ vehicleId: res.vehicleId, startUtc: res.startUtc, endUtc: res.endUtc, optionIds: [], customer: res.customer, idempotencyKey: null, source: 'web', actor: 'client' }));
});

test('production : démarrage refusé sans configuration, simulation impossible', () => {
  const base = { publicUrl: 'https://x', dataDir: '/tmp', stripeSecretKey: null, stripeWebhookSecret: null, adminEmail: null, adminPassword: 'court', ephemeralStorage: false };
  assert.equal(configErrors({ ...base, mode: 'production' }).length >= 4, true);
  assert.equal(configErrors({ ...base, mode: 'demo' }).length, 0);
  assert.throws(() => paymentProviderName({ ...base, mode: 'production' }), /interdit en production/);
  assert.equal(paymentProviderName({ ...base, mode: 'demo' }), 'simulation');
  // Hébergement sans disque persistant : production refusée même avec toutes les clés.
  const full = { ...base, mode: 'production' as const, stripeSecretKey: 'sk', stripeWebhookSecret: 'wh', adminEmail: 'a@b.fr', adminPassword: 'x'.repeat(12) };
  process.env.PUBLIC_URL = 'https://x';
  assert.equal(configErrors({ ...full, ephemeralStorage: false }).length, 0);
  assert.match(configErrors({ ...full, ephemeralStorage: true })[0], /non persistant/);
  delete process.env.PUBLIC_URL;
});
