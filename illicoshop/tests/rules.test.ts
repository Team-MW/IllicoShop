import test from 'node:test';
import assert from 'node:assert/strict';
import { parisLocalToUtcMs, parseParisInput, toParisInput } from '../src/lib/time';
import { advanceAmount, billableDays, computeQuote } from '../src/lib/pricing';
import { findConflicts } from '../src/lib/availability';
import type { RentalOption } from '../src/lib/types';

const paris = (s: string) => parseParisInput(s)!;

test('heure de Paris → UTC, été comme hiver', () => {
  assert.equal(parisLocalToUtcMs(2026, 1, 15, 10, 0), Date.UTC(2026, 0, 15, 9, 0)); // hiver : UTC+1
  assert.equal(parisLocalToUtcMs(2026, 7, 15, 10, 0), Date.UTC(2026, 6, 15, 8, 0)); // été : UTC+2
  assert.equal(toParisInput(Date.UTC(2026, 6, 15, 8, 0)), '2026-07-15T10:00');
});

test('une heure inexistante ou une date invalide est refusée', () => {
  // 29 mars 2026 : on passe de 02:00 à 03:00, 02:30 n'existe pas.
  assert.equal(parisLocalToUtcMs(2026, 3, 29, 2, 30), null);
  assert.notEqual(parisLocalToUtcMs(2026, 3, 29, 3, 0), null);
  assert.equal(parseParisInput('2026-02-31T10:00'), null);
  assert.equal(parseParisInput('n-importe-quoi'), null);
  // Heure ambiguë (25 octobre 2026, 02:30 existe deux fois) : première occurrence.
  assert.equal(parisLocalToUtcMs(2026, 10, 25, 2, 30), Date.UTC(2026, 9, 25, 0, 30));
});

test('jours facturables : chaque tranche de 24 h commencée, 1 jour minimum', () => {
  assert.equal(billableDays(paris('2026-06-01T10:00'), paris('2026-06-01T12:00')), 1);
  assert.equal(billableDays(paris('2026-06-01T10:00'), paris('2026-06-02T10:00')), 1);
  assert.equal(billableDays(paris('2026-06-01T10:00'), paris('2026-06-02T10:30')), 2);
  assert.equal(billableDays(paris('2026-06-01T10:00'), paris('2026-06-04T09:00')), 3);
  // Nuit du changement d'heure : 24 h « murales » = 1 jour, pas 2.
  assert.equal(billableDays(paris('2026-10-24T10:00'), paris('2026-10-25T10:00')), 1);
  assert.equal(billableDays(paris('2026-03-28T10:00'), paris('2026-03-29T10:00')), 1);
});

test('devis en centimes entiers, options par jour et au forfait', () => {
  const options: RentalOption[] = [
    { id: 'a', label: 'Diable', priceCents: 500, mode: 'forfait', active: true },
    { id: 'b', label: 'Siège', priceCents: 333, mode: 'jour', active: true },
  ];
  const vehicle = { pricePerDayCents: 8000, depositCents: 100000, includedKmPerDay: 100, extraKmCents: 35 };
  const q = computeQuote(vehicle, paris('2026-06-01T10:00'), paris('2026-06-04T09:00'), options);
  assert.equal(q.days, 3);
  assert.equal(q.rentalCents, 24000);
  assert.equal(q.optionsCents, 500 + 999);
  assert.equal(q.totalCents, 25499);
  assert.equal(q.includedKm, 300);
  assert.equal(q.depositCents, 100000);
  assert.ok(Number.isInteger(q.totalCents));
  assert.equal(q.ttcHypothesis, true);
  assert.equal(advanceAmount(25499, 30), 7650); // arrondi au centime supérieur
  assert.throws(() => computeQuote({ ...vehicle, pricePerDayCents: null }, 0, 1));
});

test('une caution inconnue reste null, jamais 0, et n’entre pas dans le total', () => {
  const q = computeQuote({ pricePerDayCents: 8000, depositCents: null, includedKmPerDay: null, extraKmCents: null }, paris('2026-06-01T10:00'), paris('2026-06-02T10:00'));
  assert.equal(q.depositCents, null);
  assert.equal(q.depositUnknown, true);
  assert.equal(q.totalCents, 8000);
  assert.equal(q.includedKm, null);
});

test('disponibilités : intervalles semi-ouverts, temps de préparation, blocages', () => {
  const existing = { id: 'r1', number: 'IS-2026-0001', vehicleId: 'U01', startUtc: paris('2026-06-01T10:00'), endUtc: paris('2026-06-02T10:00'), status: 'confirmee' as const };
  const base = { vehicleId: 'U01', reservations: [existing], blocks: [], prepMinutes: 0 };
  // Retour à 10 h et départ à 10 h : pas de chevauchement.
  assert.equal(findConflicts({ ...base, startUtc: paris('2026-06-02T10:00'), endUtc: paris('2026-06-03T10:00') }).length, 0);
  assert.equal(findConflicts({ ...base, startUtc: paris('2026-06-02T09:59'), endUtc: paris('2026-06-03T10:00') }).length, 1);
  // Avec 60 min de préparation, le départ à 10 h est refusé, 11 h accepté (dans les deux sens).
  assert.equal(findConflicts({ ...base, prepMinutes: 60, startUtc: paris('2026-06-02T10:00'), endUtc: paris('2026-06-03T10:00') }).length, 1);
  assert.equal(findConflicts({ ...base, prepMinutes: 60, startUtc: paris('2026-06-02T11:00'), endUtc: paris('2026-06-03T10:00') }).length, 0);
  assert.equal(findConflicts({ ...base, prepMinutes: 60, startUtc: paris('2026-05-31T08:00'), endUtc: paris('2026-06-01T09:30') }).length, 1);
  // Autre véhicule, ou réservation annulée : aucun conflit.
  assert.equal(findConflicts({ ...base, vehicleId: 'U02', startUtc: existing.startUtc, endUtc: existing.endUtc }).length, 0);
  assert.equal(findConflicts({ ...base, reservations: [{ ...existing, status: 'annulee' }], startUtc: existing.startUtc, endUtc: existing.endUtc }).length, 0);
  // Blocage manuel (entretien).
  const blocks = [{ id: 'b1', vehicleId: 'U01', startUtc: paris('2026-07-01T08:00'), endUtc: paris('2026-07-01T18:00'), reason: 'Entretien' }];
  assert.equal(findConflicts({ ...base, blocks, startUtc: paris('2026-07-01T17:00'), endUtc: paris('2026-07-02T10:00') })[0].type, 'blocage');
  assert.equal(findConflicts({ ...base, blocks, startUtc: paris('2026-07-01T18:00'), endUtc: paris('2026-07-02T10:00') }).length, 0);
});

test('recherche de véhicule : modèle, catégorie et caractéristiques, sans accents ni casse', async () => {
  const { vehicleMatches, fold } = await import('../src/lib/search');
  const { seedVehicles } = await import('../src/lib/seed');
  const fleet = seedVehicles(Date.now());
  const find = (q: string, internal = false) => fleet.filter((v) => vehicleMatches(v, q, { internal })).map((v) => v.id);
  assert.equal(fold('Caisse + Hayon 20 m³ — Étagé'), 'caisse hayon 20 m3 etage');
  assert.deepEqual(find(''), fleet.map((v) => v.id)); // recherche vide : tout le parc
  assert.deepEqual(find('MASTER'), ['U01']);
  assert.deepEqual(find('  bóxer '), ['U03']);
  assert.ok(find('fourgon').includes('U01') && !find('fourgon').includes('C01'));
  assert.deepEqual(find('hayon'), ['U02']);
  assert.deepEqual(find('permis c').sort(), ['C01', 'C02']);
  assert.deepEqual(find('iveco fourgon').sort(), ['U06', 'U07']); // tous les mots doivent correspondre
  assert.deepEqual(find('ducato hayon'), ['U02']);
  assert.deepEqual(find('zzz introuvable'), []);
  // L'immatriculation et l'état « brouillon » ne se cherchent que dans l'espace agence.
  fleet[0].plate = 'AB-123-CD';
  assert.deepEqual(find('ab123cd'), []);
  assert.deepEqual(find('ab123cd', true), ['U01']);
  assert.deepEqual(find('AB-123', true), ['U01']);
  assert.ok(find('brouillon', true).includes('R01') && !find('brouillon').includes('R01'));  // Réservations : numéro partiel, téléphone, premières lettres pendant la frappe.
  const { matches } = await import('../src/lib/search');
  const row = fold('IS-2026-0042 0042 Karim Benali karim@exemple.fr 07 98 76 54 32 0798765432 Peugeot Boxer U03 Confirmée');
  for (const q of ['42', '042', '0798', 'be', 'ben', 'enali', 'karim boxer', 'u03']) assert.equal(matches(row, q), true, q);
  for (const q of ['99', 'x', 'a', 'en', 'durand']) assert.equal(matches(row, q), false, q);
});

test('saisie : téléphone, numéros de permis et de pièce, nom et dates contrôlés', async () => {
  const v = await import('../src/lib/validation');
  assert.equal(v.formatPhone('0612345678999'), '06 12 34 56 78'); // 10 chiffres au plus
  assert.equal(v.formatPhone('+33612345678'), '+33 6 12 34 56 78');
  for (const ok of ['06 12 34 56 78', '0561234567', '+33 6 12 34 56 78', '+32470123456']) assert.equal(v.isValidPhone(ok), true, ok);
  for (const ko of ['0612', '06123456789', '1612345678', '+3361234567', 'abc']) assert.equal(v.isValidPhone(ko), false, ko);
  assert.equal(v.normalizeDoc(' 12ab-345 678 ', 16), '12AB345678');
  assert.equal(v.normalizeDoc('ABCDEFGHIJKLMNOPQRS', v.LICENSE_MAX).length, 16);
  assert.equal(v.isValidLicense('12AB34567890'), true);
  assert.equal(v.isValidLicense('AB1'), false);
  assert.equal(v.isValidIdNumber('X4RTBPFW4'), true);
  assert.equal(v.isValidIdNumber('1234567890123'), false);
  assert.equal(v.cleanName('Jean-Pierre 2 L’Écuyer!'), 'Jean-Pierre L’Écuyer');
  assert.equal(v.isValidName('Zoé'), true);
  assert.equal(v.isValidName('Gggg 123'), false);
  const now = new Date('2026-12-02T12:00:00Z');
  assert.equal(v.birthDateError('2010-01-01', now), 'Le conducteur doit être majeur.');
  assert.equal(v.birthDateError('1990-03-02', now), null);
  assert.match(v.licenseDateError('2030-01-01', '1990-03-02', now) ?? '', /invalide/);
  assert.equal(v.licenseDateError('2000-01-01', '1990-03-02', now), null); // pas de comparaison avec la date de naissance
  assert.equal(v.licenseDateError('2012-05-14', '1990-03-02', now), null);
});

test('retard de restitution : durée lisible, marge d’une heure, jours facturables', async () => {
  const { fmtDuration, lateInfo } = await import('../src/lib/lateness');
  assert.equal(fmtDuration(45 * 60_000), '45 min');
  assert.equal(fmtDuration(200 * 60_000), '3 h 20');
  assert.equal(fmtDuration((52 * 60 + 5) * 60_000), '2 j 4 h');
  const start = Date.UTC(2026, 5, 1, 7); // 1er juin, 9 h à Paris
  const res = { status: 'en_cours' as const, return: null, startUtc: start, endUtc: start + 86_400_000, quote: { days: 1, pricePerDayCents: 7100 } as never };
  assert.equal(lateInfo(res, res.endUtc - 1), null); // pas encore l'heure
  assert.deepEqual(lateInfo(res, res.endUtc + 30 * 60_000), { ms: 1_800_000, label: '30 min', days: 0, feeCents: 0, inGrace: true });
  const two = lateInfo(res, res.endUtc + 3 * 3_600_000)!;
  assert.deepEqual([two.label, two.days, two.feeCents, two.inGrace], ['3 h', 1, 7100, false]);
  assert.equal(lateInfo(res, res.endUtc + 26 * 3_600_000)!.days, 2);
  assert.equal(lateInfo({ ...res, return: { atUtc: 0, km: 0, fuel: '', notes: '', by: '' } }, res.endUtc + 3_600_000 * 5), null); // déjà rendu
});

test('retard : marge d’une heure distincte de « journée déjà payée », prix d’une journée avec options, ponctualité', async () => {
  const { lateInfo, lateDayCents, lateBillingText, punctuality } = await import('../src/lib/lateness');
  // Location 8 h → 18 h, rendue à 21 h : 3 h de retard, mais la journée entamée est déjà payée.
  const start = Date.UTC(2026, 5, 1, 6);
  const res = { status: 'en_cours' as const, return: null, startUtc: start, endUtc: start + 10 * 3_600_000, quote: { days: 1, pricePerDayCents: 7100, lines: [{ optionId: 'o', label: 'Diable', mode: 'jour' as const, unitCents: 500, totalCents: 500 }] } as never };
  const info = lateInfo(res, start + 13 * 3_600_000)!;
  assert.deepEqual([info.days, info.inGrace], [0, false]);
  assert.match(lateBillingText(info), /journée entamée est déjà payée/);
  assert.match(lateBillingText(lateInfo(res, start + 10.5 * 3_600_000)!), /marge d’une heure/);
  assert.equal(lateDayCents({ pricePerDayCents: 7100, lines: [{ optionId: 'o', label: 'Diable', mode: 'jour', unitCents: 500, totalCents: 500 }] }), 7600);
  assert.equal(lateInfo(res, start + 26 * 3_600_000)!.feeCents, 7600);
  assert.deepEqual(punctuality({ lateMs: 20 * 60_000 }), { known: true, late: false, text: 'Rendu à l’heure (dans la marge d’une heure)' });
  assert.equal(punctuality({ lateMs: 2 * 3_600_000 }).late, true);
  assert.equal(punctuality({}).known, false);
});
