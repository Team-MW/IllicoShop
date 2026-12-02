import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Base temporaire et mode démo (simulation) : aucun appel réseau.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'illico-test-'));
process.env.APP_MODE = 'demo';
delete process.env.STRIPE_SECRET_KEY;
delete process.env.SUPABASE_URL;
delete process.env.CLERK_SECRET_KEY; // tests hermétiques : connexion locale, sans service externe
delete process.env.SMTP_HOST; // jamais d'e-mail réel pendant les tests
delete process.env.SMTP_USER;
delete process.env.SMTP_PASSWORD;
delete process.env.STRIPE_SECRET_KEY;

import { getStore } from '../src/lib/db';
import * as svc from '../src/lib/services';
import { computeTotals, currentDeposit, departureBlockers, depositView } from '../src/lib/finance';
import { normalizeStripeEvent, signStripePayload, verifyStripeSignature } from '../src/lib/payments/stripe';
import { configErrors, customAdmin, demoAccountActive, isHosted, paymentProviderName } from '../src/lib/config';
import { DAY, HOUR } from '../src/lib/time';
import { AppError } from '../src/lib/types';

// Les tests ne dépendent pas de la grille tarifaire : le véhicule de référence est fixé à 80 € par jour.
before(async () => {
  await getStore().tx((d) => void (d.vehicles.find((v) => v.id === 'U01')!.pricePerDayCents = 8000));
});

const ACTOR = 'test@agence';
let slot = 0;

async function book(vehicleId = 'U01', key: string | null = null) {
  slot += 1;
  const startUtc = Date.now() + DAY + slot * 3 * DAY;
  return svc.createReservation({
    vehicleId,
    startUtc,
    endUtc: startUtc + 2 * DAY,
    optionIds: [],
    customer: { name: 'Camille Martin', email: `camille${slot}@example.org`, phone: '06 00 00 00 00', licenseNumber: '12AB34567' },
    idempotencyKey: key,
    source: 'web',
    actor: 'client',
  });
}

test('préparation : l’agence publie le camion avec hayon (en brouillon par défaut)', async () => {
  await assert.rejects(async () => book('U02'), /pas réservable/); // brouillon : invisible et non réservable
  await svc.setVehiclePublished('U02', true, ACTOR);
});

const simId = (url: string) => url.split('/').pop()!;
const fresh = async (id: string) => (await (await getStore().read())).reservations.find((r) => r.id === id)!;

test('parcours complet : réservation → paiement → caution → départ → retour → clôture', async () => {
  const res = await book();
  assert.match(res.number, /^IS-\d{4}-\d{4}$/);
  // Sur le site, payer est obligatoire : la demande attend le paiement, le créneau est retenu 30 minutes.
  assert.equal(res.status, 'attente_paiement');
  assert.ok(res.holdUntil! > Date.now() + 29 * 60_000 && res.holdUntil! <= Date.now() + svc.HOLD_MS);
  assert.equal(res.depositCents, null); // caution inconnue : jamais 0
  assert.equal(res.quote.totalCents, 16000);
  await assert.rejects(svc.setReservationStatus(res.id, 'confirmee', ACTOR), /non autorisé/); // pas de confirmation sans paiement

  // Paiement en ligne (simulation) : rien n'est payé tant que l'événement n'est pas appliqué.
  const payUrl = await svc.startOnlinePayment(res.token);
  assert.equal(computeTotals(await fresh(res.id), (await getStore().read()).payments).paidGrossCents, 0);
  assert.equal((await fresh(res.id)).status, 'attente_paiement');
  await svc.completeSimulation(simId(payUrl), 'success');
  await svc.completeSimulation(simId(payUrl), 'success'); // rejouer ne compte pas deux fois
  // Payée : la demande est transmise à l'agence, qui la valide.
  assert.equal((await fresh(res.id)).status, 'attente_validation');
  await svc.setReservationStatus(res.id, 'confirmee', ACTOR);
  let db = (await getStore().read());
  assert.equal(computeTotals(await fresh(res.id), db.payments).dueCents, 0);
  assert.equal(db.payments.filter((p) => p.status === 'succeeded').length, 1);

  // Départ refusé : caution et dossier manquants.
  await assert.rejects(async () => svc.recordDeparture(res.id, { km: 1000, fuel: 'Plein' }, ACTOR), /Départ refusé/);
  await assert.rejects(async () => svc.requestDeposit(res.id, null, ACTOR), /à confirmer/);

  // L'agence fixe le montant et demande l'empreinte ; trop tôt pour la déposer (départ dans > 2 jours).
  await svc.requestDeposit(res.id, 80000, ACTOR);
  await assert.rejects(svc.startDepositCheckout(res.token), /à partir du/);
  await getStore().tx((d) => {
    const r = d.reservations.find((x) => x.id === res.id)!;
    r.startUtc = Date.now() + 6 * HOUR;
    r.endUtc = r.startUtc + 2 * DAY;
  });
  const depUrl = await svc.startDepositCheckout(res.token);
  await svc.completeSimulation(simId(depUrl), 'success');
  db = (await getStore().read());
  assert.equal(depositView(currentDeposit(await fresh(res.id), db.deposits), Date.now()), 'authorized');
  // Une caution n'est jamais du chiffre d'affaires.
  assert.equal(computeTotals(await fresh(res.id), db.payments).paidGrossCents, 16000);

  await svc.updateDossier(res.id, { licenseChecked: true, idChecked: true }, ACTOR);
  // Le contrat doit être signé avant la remise des clés.
  assert.deepEqual(departureBlockers(await fresh(res.id), db.payments, db.deposits, Date.now()), ['Contrat de location non signé.']);
  await svc.setContractSigned(res.id, true, ACTOR);
  assert.deepEqual(departureBlockers(await fresh(res.id), db.payments, db.deposits, Date.now()), []);

  // Une empreinte expirée bloque de nouveau le départ.
  const later = Date.now() + 7 * DAY;
  assert.equal(depositView(currentDeposit(await fresh(res.id), db.deposits), later), 'expired');
  assert.equal(departureBlockers(await fresh(res.id), db.payments, db.deposits, later).length, 1);

  await svc.recordDeparture(res.id, { km: 1000, fuel: 'Plein' }, ACTOR);
  assert.equal((await fresh(res.id)).status, 'en_cours');
  await assert.rejects(async () => svc.recordReturn(res.id, { km: 900, fuel: 'Plein', notes: '' }, ACTOR), /inférieur/);
  await svc.recordReturn(res.id, { km: 1240, fuel: 'Plein', notes: 'RAS' }, ACTOR);

  // Clôture refusée tant que l'empreinte est active.
  await assert.rejects(async () => svc.closeReservation(res.id, ACTOR), /caution/);
  await svc.releaseDeposit(res.id, ACTOR);

  // Un remboursement partiel ne fait pas réapparaître un reste à payer.
  const payment = (await getStore().read()).payments.find((p) => p.reservationId === res.id && p.kind === 'payment')!;
  await svc.refundPayment(res.id, { paymentId: payment.id, amountCents: 2000, note: 'Geste commercial' }, ACTOR);
  await assert.rejects(svc.refundPayment(res.id, { paymentId: payment.id, amountCents: 15000, note: '' }, ACTOR), /remboursable/);
  const t = computeTotals(await fresh(res.id), (await getStore().read()).payments);
  assert.deepEqual([t.paidGrossCents, t.refundedCents, t.netCents, t.dueCents], [16000, 2000, 14000, 0]);

  await svc.closeReservation(res.id, ACTOR);
  assert.equal((await fresh(res.id)).status, 'cloturee');
  const actions = (await getStore().read()).audit.map((a) => a.action);
  for (const a of ['reservation.creation', 'paiement.recu', 'caution.demande', 'caution.autorisee', 'reservation.depart', 'caution.liberation', 'paiement.remboursement', 'reservation.cloture']) {
    assert.ok(actions.includes(a), `audit : ${a}`);
  }
});

test('pas de double réservation, idempotence, brouillons non réservables', async () => {
  const key = 'idem-key-123456';
  const a = await book('U02', key);
  const again = await svc.createReservation({ ...{ vehicleId: 'U02', startUtc: a.startUtc, endUtc: a.endUtc, optionIds: [], customer: a.customer, source: 'web' as const, actor: 'client' }, idempotencyKey: key });
  assert.equal(again.id, a.id); // double clic : même réservation
  await assert.rejects(
    async () => svc.createReservation({ vehicleId: 'U02', startUtc: a.startUtc + HOUR, endUtc: a.endUtc + HOUR, optionIds: [], customer: a.customer, idempotencyKey: null, source: 'web', actor: 'client' }),
    (e: unknown) => e instanceof AppError && e.status === 409,
  );
  // Véhicule proposé (brouillon) : ni réservable ni publiable tant qu'il n'est pas confirmé.
  await assert.rejects(async () => book('R01'), /pas réservable/);
  // Véhicule publié « tarif sur demande » : visible, mais pas réservable en ligne.
  await getStore().tx((d) => void (d.vehicles.find((v) => v.id === 'U04')!.pricePerDayCents = null));
  await assert.rejects(async () => book('U04'), /Tarif non défini/);
  await getStore().tx((d) => void (d.vehicles.find((v) => v.id === 'U04')!.pricePerDayCents = 8000));
  // Tous les véhicules du parc ont un tarif de départ.
  assert.deepEqual((await getStore().read()).vehicles.filter((v) => v.status === 'publie' && v.id !== 'U02').map((v) => `${v.id}:${v.pricePerDayCents! / 100}`), ['U01:80', 'U03:71', 'U04:80', 'U05:80', 'U06:80', 'U07:80', 'C01:190', 'C02:279']);
  await assert.rejects(async () => svc.setVehiclePublished('R01', true, ACTOR), /Publication refusée/);
  assert.equal(svc.findByToken((await getStore().read()), 'x'.repeat(48)), null);
});

test('TPE : paiement à rapprocher, doublon de référence refusé, carte jamais stockée', async () => {
  const res = await book();
  await svc.setReservationStatus(res.id, 'attente_validation', ACTOR); // l'agence accepte un règlement au comptoir
  await svc.recordTpePayment(res.id, { amountCents: 6000, tpeRef: 'TK-0001', last4: '4242' }, ACTOR);
  await assert.rejects(async () => svc.recordTpePayment(res.id, { amountCents: 1000, tpeRef: 'TK-0001', last4: '' }, ACTOR), (e: unknown) => e instanceof AppError && e.status === 409);
  await assert.rejects(async () => svc.recordTpeDeposit(res.id, { amountCents: 50000, tpeRef: 'TK-0001', last4: '' }, ACTOR), /déjà enregistrée/);
  await assert.rejects(async () => svc.recordTpePayment(res.id, { amountCents: 1000, tpeRef: 'TK-0002', last4: '4242424242424242' }, ACTOR), /4 derniers chiffres/);
  await assert.rejects(async () => svc.recordTpePayment(res.id, { amountCents: 999999, tpeRef: 'TK-0003', last4: '' }, ACTOR), /reste dû/);
  const rec = (await getStore().read()).payments.find((p) => p.tpeRef === 'TK-0001')!;
  assert.equal(rec.reconciled, false);
  await svc.reconcileRecord(rec.id, ACTOR);
  assert.equal((await getStore().read()).payments.find((p) => p.id === rec.id)!.reconciled, true);
  assert.equal(computeTotals(await fresh(res.id), (await getStore().read()).payments).dueCents, 10000);
});

test('webhook : signature vérifiée, événements dédoublonnés et normalisés', async () => {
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
  assert.equal(await svc.applyPaymentEvent({ id: 'evt_inconnu', type: 'succeeded', recordId: 'pay_inexistant' }), 'ignored');
  assert.equal(await svc.applyPaymentEvent({ id: 'evt_inconnu', type: 'succeeded', recordId: 'pay_inexistant' }), 'duplicate');
});

test('route du webhook : attend la fin de l’écriture avant de répondre à Stripe', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_route_test';
  const { POST } = await import('../src/app/api/v1/webhooks/payments/route');
  const res = await book();
  await svc.startOnlinePayment(res.token);
  const rec = (await getStore().read()).payments.find((p) => p.reservationId === res.id)!;
  const payload = JSON.stringify({ id: 'evt_route_1', type: 'payment_intent.succeeded', data: { object: { id: 'pi_route_1', amount_received: 16000, metadata: { recordId: rec.id } } } });
  const call = (sig: string) => POST(new Request('http://x/api/v1/webhooks/payments', { method: 'POST', body: payload, headers: { 'stripe-signature': sig } }));
  const sig = signStripePayload(payload, 'whsec_route_test', Math.floor(Date.now() / 1000));
  assert.equal((await call('t=1,v1=faux')).status, 400);
  // Le résultat doit être une valeur réelle (« applied »), pas une promesse encore en cours.
  assert.deepEqual(await (await call(sig)).json(), { received: true, result: 'applied' });
  assert.equal((await getStore().read()).payments.find((p) => p.id === rec.id)!.status, 'succeeded');
  assert.deepEqual(await (await call(sig)).json(), { received: true, result: 'duplicate' }); // rejeu par Stripe
  delete process.env.STRIPE_WEBHOOK_SECRET;
});

test('prolongation : le prix augmente au tarif figé, la disponibilité est revérifiée, le reste dû se paie', async () => {
  const res = await book('U01');
  const initialEnd = res.endUtc; // copie : l'objet renvoyé est celui de la base, il sera modifié par la prolongation
  slot += 2; // laisse la place aux jours ajoutés avant la réservation du test suivant
  const url = await svc.startOnlinePayment(res.token);
  await svc.completeSimulation(simId(url), 'success');
  assert.equal(computeTotals(await fresh(res.id), (await getStore().read()).payments).dueCents, 0);

  // Même si le tarif du véhicule change entre-temps, la prolongation garde le prix figé à la réservation.
  await getStore().tx((d) => void (d.vehicles.find((v) => v.id === 'U01')!.pricePerDayCents = 9900));
  const preview = svc.extensionPreview(await getStore().read(), await fresh(res.id))!;
  assert.deepEqual([preview.extraCents, preview.available], [8000, true]);
  const out = await svc.extendReservation({ token: res.token }, 1, 'client');
  assert.equal(out.extraCents, 8000);
  let r = await fresh(res.id);
  assert.deepEqual([r.quote.days, r.quote.totalCents, r.endUtc - initialEnd], [3, 24000, DAY]);
  // Le jour ajouté reste à payer, et se règle en ligne directement.
  assert.equal(computeTotals(r, (await getStore().read()).payments).dueCents, 8000);
  const url2 = await svc.startOnlinePayment(res.token);
  await svc.completeSimulation(simId(url2), 'success');
  assert.equal(computeTotals(await fresh(res.id), (await getStore().read()).payments).dueCents, 0);

  // Prolongation refusée si le véhicule est réservé juste après.
  r = await fresh(res.id);
  const next = await svc.createReservation({ vehicleId: 'U01', startUtc: r.endUtc + 2 * HOUR, endUtc: r.endUtc + DAY, optionIds: [], customer: { ...r.customer, email: 'suivant@example.org' }, idempotencyKey: null, source: 'agence', actor: ACTOR });
  await assert.rejects(svc.extendReservation({ id: res.id }, 1, ACTOR), /déjà réservé ensuite/);
  assert.equal((await fresh(res.id)).quote.days, 3); // rien n'a changé
  await svc.setReservationStatus(next.id, 'annulee', ACTOR);
  await assert.doesNotReject(svc.extendReservation({ id: res.id }, 2, ACTOR)); // l'agence peut ajouter plusieurs jours
  assert.equal((await fresh(res.id)).quote.totalCents, 40000);
  // Une réservation annulée ne se prolonge plus.
  await assert.rejects(svc.extendReservation({ id: next.id }, 1, ACTOR), /ne peut plus être prolongée/);
  await getStore().tx((d) => void (d.vehicles.find((v) => v.id === 'U01')!.pricePerDayCents = 8000));
  assert.ok((await getStore().read()).audit.some((a) => a.action === 'reservation.prolongation'));
});

test('paiement obligatoire : créneau retenu 30 minutes, libéré s’il n’est pas payé', async () => {
  slot += 1;
  const startUtc = Date.now() + 300 * DAY;
  const ask = (email: string) => svc.createReservation({ vehicleId: 'U01', startUtc, endUtc: startUtc + DAY, optionIds: [], customer: { name: 'Client Retenue', email, phone: '06 00 00 00 00', licenseNumber: 'X12345' }, idempotencyKey: null, source: 'web', actor: 'client' });
  const expire = (id: string, minutesAgo: number) => getStore().tx((d) => void (d.reservations.find((r) => r.id === id)!.holdUntil = Date.now() - minutesAgo * 60_000));

  const a = await ask('a@example.org');
  await assert.rejects(ask('b@example.org'), (e: unknown) => e instanceof AppError && e.status === 409); // créneau retenu pendant le paiement
  // Délai dépassé depuis 1 minute : le créneau est de nouveau libre pour un autre client.
  await expire(a.id, 1);
  const b = await ask('b@example.org');
  // Le premier client revient payer trop tard : refusé, puisque le véhicule est pris.
  await assert.rejects(svc.startOnlinePayment(a.token), /réservé entre-temps/);
  // Bien après le délai, la demande impayée est annulée automatiquement.
  await expire(a.id, 45);
  await svc.cleanupExpired();
  assert.equal((await fresh(a.id)).status, 'annulee');

  // Le second paie : sa réservation est prise en compte.
  const urlB = await svc.startOnlinePayment(b.token);
  await svc.completeSimulation(simId(urlB), 'success');
  assert.equal((await fresh(b.id)).status, 'attente_validation');
  await svc.setReservationStatus(b.id, 'annulee', ACTOR);

  // Paiement confirmé après le délai alors que le créneau a été repris : annulation + alerte de remboursement.
  const c = await ask('c@example.org');
  const urlC = await svc.startOnlinePayment(c.token);
  await expire(c.id, 2);
  const d2 = await ask('d@example.org');
  await svc.completeSimulation(simId(urlC), 'success');
  assert.equal((await fresh(c.id)).status, 'annulee');
  assert.ok((await getStore().read()).alerts.some((al) => al.reservationId === c.id && al.type === 'paiement_apres_annulation'));
  await svc.setReservationStatus(d2.id, 'annulee', ACTOR);

  // Mode acompte : régler l'acompte suffit à réserver. L'agence peut aussi accepter sans paiement en ligne.
  await getStore().tx((d) => void (d.settings.paymentMode = 'acompte'));
  const e2 = await ask('e@example.org');
  const urlE = await svc.startOnlinePayment(e2.token);
  await svc.completeSimulation(simId(urlE), 'success');
  const paid = computeTotals(await fresh(e2.id), (await getStore().read()).payments);
  assert.deepEqual([paid.paidGrossCents, paid.dueCents, (await fresh(e2.id)).status], [2400, 5600, 'attente_validation']);
  await svc.setReservationStatus(e2.id, 'annulee', ACTOR);
  await getStore().tx((d) => void (d.settings.paymentMode = 'integral'));
  const f = await ask('f@example.org');
  await svc.setReservationStatus(f.id, 'attente_validation', ACTOR);
  assert.equal((await fresh(f.id)).holdUntil, null);
  await svc.setReservationStatus(f.id, 'annulee', ACTOR);
});

test('paiement reçu après annulation : enregistré, avec une alerte', async () => {
  const res = await book();
  const url = await svc.startOnlinePayment(res.token);
  await svc.setReservationStatus(res.id, 'annulee', ACTOR);
  await assert.rejects(svc.startOnlinePayment(res.token), /Aucun paiement/);
  await svc.completeSimulation(simId(url), 'success');
  const db = (await getStore().read());
  assert.equal(computeTotals(await fresh(res.id), db.payments).paidGrossCents, 16000); // jamais perdu en silence
  const alerts = db.alerts.filter((a) => a.reservationId === res.id);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].type, 'paiement_apres_annulation');
  // L'annulation a libéré le créneau.
  await assert.doesNotReject(async () => svc.createReservation({ vehicleId: res.vehicleId, startUtc: res.startUtc, endUtc: res.endUtc, optionIds: [], customer: res.customer, idempotencyKey: null, source: 'web', actor: 'client' }));
});

test('production : démarrage refusé sans configuration, simulation impossible', () => {
  const base = { publicUrl: 'https://x', dataDir: '/tmp', stripeSecretKey: null, stripeWebhookSecret: null, adminEmail: null, adminPassword: 'court', ephemeralStorage: false, supabaseUrl: null, supabaseSecretKey: null, supabasePrefix: 'db', supabaseBackend: 'storage' as const };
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
  // Compte personnalisé : remplace le compte de démonstration, même en mode démo.
  assert.equal(demoAccountActive({ ...base, mode: 'demo' }), true); // mot de passe trop court : ignoré
  assert.equal(demoAccountActive({ ...full, mode: 'demo' }), false);
  assert.equal(customAdmin({ ...full, adminEmail: 'Chef@Agence.FR' })?.email, 'chef@agence.fr');
  assert.equal(isHosted({ ...base, mode: 'demo', publicUrl: 'http://localhost:3000' }), false);
  assert.equal(isHosted({ ...base, mode: 'demo', publicUrl: 'https://illicoshop.vercel.app' }), true);
});
