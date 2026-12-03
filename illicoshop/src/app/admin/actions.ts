'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { failure, success, type ActionState } from '@/lib/action';
import { currentSessionHash, login, logout, requireUserForAction } from '@/lib/auth';
import { parseEuros, parseIntOrNull } from '@/lib/format';
import * as svc from '@/lib/services';
import { parseParisInput } from '@/lib/time';
import { clerkEnabled } from '@/lib/config';
import { AppError, ROLES, type DocumentKind, type ReservationStatus, type Role, type User, type VehicleCategory } from '@/lib/types';

// Chaque action revérifie la session et le rôle minimum côté serveur.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const on = (fd: FormData, k: string) => fd.get(k) === 'on';
const orNull = (s: string) => (s === '' ? null : s);

async function run(min: Role, fn: (user: User) => Promise<string | void> | string | void): Promise<ActionState> {
  try {
    const user = await requireUserForAction(min);
    const message = await fn(user);
    revalidatePath('/admin', 'layout');
    return success(message || 'Enregistré.');
  } catch (e) {
    revalidatePath('/admin', 'layout');
    return failure(e);
  }
}

function required(n: number | null, label: string): number {
  if (n === null) throw new AppError(`${label} obligatoire.`);
  return n;
}

// ── Session ──
export async function loginAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await login(str(fd, 'email'), String(fd.get('password') ?? ''));
  } catch (e) {
    return failure(e);
  }
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect('/admin/connexion');
}

export async function changePasswordAction(_p: ActionState, fd: FormData) {
  return run('chauffeur', async (u) => {
    if (clerkEnabled()) throw new AppError('Le mot de passe est géré par Clerk.');
    if (String(fd.get('next')) !== String(fd.get('confirm'))) throw new AppError('Les deux mots de passe ne correspondent pas.');
    await svc.changePassword(u.id, String(fd.get('current') ?? ''), String(fd.get('next') ?? ''), await currentSessionHash());
    return 'Mot de passe modifié.';
  });
}

// ── Réservations ──
/** Saisie manuelle d'une réservation par l'agence (comptoir, téléphone), avec encaissement immédiat facultatif. */
export async function createReservationAdminAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  let warning = '';
  try {
    const u = await requireUserForAction('agent');
    const res = await svc.createReservation({
      vehicleId: str(fd, 'vehicleId'),
      startUtc: parseParisInput(str(fd, 'debut')),
      endUtc: parseParisInput(str(fd, 'fin')),
      optionIds: fd.getAll('options').map(String),
      customer: {
        name: str(fd, 'name'),
        email: str(fd, 'email'),
        phone: str(fd, 'phone'),
        licenseNumber: str(fd, 'license'),
        address: str(fd, 'address'),
        birthDate: str(fd, 'birthDate'),
        birthPlace: str(fd, 'birthPlace'),
        licenseDate: str(fd, 'licenseDate'),
        licensePlace: str(fd, 'licensePlace'),
        idNumber: str(fd, 'idNumber'),
      },
      idempotencyKey: str(fd, 'idem') || null,
      source: 'agence',
      actor: u.email,
      pricePerDayOverrideCents: parseEuros(fd.get('priceOverride'), 'Tarif journalier'),
      depositOverrideCents: parseEuros(fd.get('depositOverride'), 'Caution'),
      internalNote: str(fd, 'internalNote'),
    });
    id = res.id;
    // Encaissement saisi en même temps : s'il échoue, la réservation existe quand même et l'agent est prévenu.
    const paid = parseEuros(fd.get('paidAmount'), 'Montant encaissé');
    if (paid) {
      try {
        const means = str(fd, 'paidMeans');
        if (means === 'tpe') await svc.recordTpePayment(id, { amountCents: paid, tpeRef: str(fd, 'paidRef'), last4: str(fd, 'paidLast4') }, u.email);
        else await svc.recordManualPayment(id, { amountCents: paid, means: means as svc.ManualMeans, note: str(fd, 'paidRef') }, u.email);
      } catch (e) {
        warning = [warning, `encaissement non enregistré : ${e instanceof AppError ? e.message : 'erreur'}`].filter(Boolean).join(' · ');
      }
    }
    // Après l'encaissement : l'e-mail indique ce qui est déjà réglé. Réservation saisie par l'agence : confirmée d'emblée, le client reçoit son e-mail (sauf si la case est décochée).
    if (!fd.get('sendMailShown') || fd.get('sendMail') === 'oui') {
      const mail = await svc.sendConfirmationMail(id, u.email).catch(() => ({ ok: false, error: 'erreur d’envoi', to: '' }));
      if (!mail.ok) warning = `e-mail de confirmation non envoyé (${mail.error})`;
    }
  } catch (e) {
    return failure(e);
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/reservations/${id}${warning ? `?avertissement=${encodeURIComponent(`Réservation créée, mais : ${warning}.`)}` : ''}`);
}

export async function manualPaymentAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.recordManualPayment(str(fd, 'id'), { amountCents: required(parseEuros(fd.get('amount')), 'Montant'), means: str(fd, 'means') as svc.ManualMeans, note: str(fd, 'note') }, u.email);
    return 'Paiement enregistré.';
  });
}

export async function setStatusAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const id = str(fd, 'id');
    const to = str(fd, 'to') as ReservationStatus;
    await svc.setReservationStatus(id, to, u.email, orNull(str(fd, 'note')));
    if (to !== 'confirmee') return;
    // Validation : le client reçoit son e-mail de confirmation. Un échec d'envoi n'annule pas la validation.
    const mail = await svc.sendConfirmationMail(id, u.email).catch(() => ({ ok: false, error: 'erreur d’envoi', to: '' }));
    return mail.ok ? `Réservation validée. E-mail de confirmation envoyé à ${mail.to}.` : `Réservation validée. L’e-mail n’a pas pu être envoyé : ${mail.error}.`;
  });
}

export async function resendConfirmationAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const mail = await svc.sendConfirmationMail(str(fd, 'id'), u.email);
    if (!mail.ok) throw new AppError(`E-mail non envoyé : ${mail.error}.`);
    return `E-mail de confirmation envoyé à ${mail.to}.`;
  });
}

export async function waiveDepositAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.waiveDeposit(str(fd, 'id'), u.email);
    return 'Aucune caution pour cette location.';
  });
}

export async function extendReservationAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const out = await svc.extendReservation({ id: str(fd, 'id') }, required(parseIntOrNull(fd.get('days'), 'Nombre de jours'), 'Nombre de jours'), u.email);
    return `Location prolongée : +${(out.extraCents / 100).toFixed(2).replace('.', ',')} € à régler.`;
  });
}

export async function tpePaymentAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.recordTpePayment(str(fd, 'id'), { amountCents: required(parseEuros(fd.get('amount')), 'Montant'), tpeRef: str(fd, 'tpeRef'), last4: str(fd, 'last4') }, u.email);
    return 'Paiement par carte enregistré.';
  });
}

export async function refundAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    await svc.refundPayment(str(fd, 'id'), { paymentId: str(fd, 'paymentId'), amountCents: required(parseEuros(fd.get('amount')), 'Montant'), note: str(fd, 'note') }, u.email);
    return 'Remboursement enregistré.';
  });
}

export async function reconcileAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => await svc.reconcileRecord(str(fd, 'recordId'), u.email));
}

export async function resolveAlertAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => await svc.resolveAlert(str(fd, 'alertId'), u.email));
}

export async function syncAction(_p: ActionState, _fd: FormData) {
  return run('agent', async (u) => {
    const n = await svc.syncAllPending(u.email);
    return `Synchronisation terminée : ${n} écriture(s) mise(s) à jour.`;
  });
}

export async function requestDepositAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.requestDeposit(str(fd, 'id'), parseEuros(fd.get('amount'), 'Caution'), u.email);
    return 'Empreinte demandée : le client peut la déposer depuis son lien de suivi.';
  });
}

export async function tpeDepositAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.recordTpeDeposit(str(fd, 'id'), { amountCents: parseEuros(fd.get('amount'), 'Caution'), tpeRef: str(fd, 'tpeRef'), last4: str(fd, 'last4') }, u.email);
    return 'Caution TPE enregistrée.';
  });
}

export async function captureDepositAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    await svc.captureDeposit(str(fd, 'id'), required(parseEuros(fd.get('amount')), 'Montant'), str(fd, 'note'), u.email);
    return 'Caution encaissée.';
  });
}

export async function releaseDepositAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.releaseDeposit(str(fd, 'id'), u.email);
    return 'Caution libérée.';
  });
}

export async function dossierAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => await svc.updateDossier(str(fd, 'id'), { licenseChecked: on(fd, 'licenseChecked'), idChecked: on(fd, 'idChecked') }, u.email));
}

export async function departureAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.recordDeparture(str(fd, 'id'), { km: required(parseIntOrNull(fd.get('km'), 'Kilométrage'), 'Kilométrage'), fuel: str(fd, 'fuel') }, u.email);
    return 'Départ enregistré.';
  });
}

export async function returnAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.recordReturn(str(fd, 'id'), { km: required(parseIntOrNull(fd.get('km'), 'Kilométrage'), 'Kilométrage'), fuel: str(fd, 'fuel'), notes: str(fd, 'notes') }, u.email);
    return 'Retour enregistré.';
  });
}

export async function closeAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    await svc.closeReservation(str(fd, 'id'), u.email);
    return 'Réservation clôturée.';
  });
}

// ── Fiche client, pièces du dossier, contrat ──
export async function updateCustomerAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.updateCustomer(
      str(fd, 'id'),
      {
        name: str(fd, 'name'),
        email: str(fd, 'email'),
        phone: str(fd, 'phone'),
        licenseNumber: str(fd, 'licenseNumber'),
        address: str(fd, 'address'),
        birthDate: str(fd, 'birthDate'),
        birthPlace: str(fd, 'birthPlace'),
        licenseDate: str(fd, 'licenseDate'),
        licensePlace: str(fd, 'licensePlace'),
        idNumber: str(fd, 'idNumber'),
      },
      u.email,
    );
    return 'Fiche client enregistrée.';
  });
}

export async function uploadDocumentAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const file = fd.get('file');
    if (!(file instanceof File) || file.size === 0) throw new AppError('Choisissez un fichier.');
    if (file.size > svc.MAX_DOCUMENT_BYTES) throw new AppError('Fichier trop volumineux (4 Mo maximum).');
    await svc.addDocument(str(fd, 'id'), { kind: str(fd, 'kind') as DocumentKind, name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }, u.email);
    return 'Document déposé.';
  });
}

export async function removeDocumentAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    await svc.removeDocument(str(fd, 'id'), str(fd, 'docId'), u.email);
    return 'Document supprimé.';
  });
}

export async function contractSignedAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const signed = str(fd, 'signed') === '1';
    await svc.setContractSigned(str(fd, 'id'), signed, u.email);
    return signed ? 'Contrat marqué comme signé.' : 'Signature annulée.';
  });
}

export async function saveContractAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const fields: Record<string, string> = {};
    for (const [k, v] of fd.entries()) if (k.startsWith('f.') && typeof v === 'string') fields[k.slice(2)] = v;
    const present = fd.getAll('p').filter((v): v is string => typeof v === 'string');
    const rev = Number(str(fd, 'rev')) || 0;
    const { signed } = await svc.saveContractFields(str(fd, 'id'), fields, u.email, { present, rev });
    return signed ? 'Contrat enregistré et signé.' : 'Contrat enregistré. Il sera marqué comme signé quand le loueur et le locataire auront signé tous les deux.';
  });
}

/**
 * Parcours départ / retour sur téléphone : enregistre l'état des lieux dans le contrat, les contrôles du dossier,
 * puis le départ (ou le retour) lui-même. Les photos sont rangées dans les pièces du dossier.
 */
export async function handoverAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    const id = str(fd, 'id');
    const mode = str(fd, 'mode') === 'retour' ? 'retour' : 'depart';
    const fields: Record<string, string> = {};
    for (const [k, v] of fd.entries()) if (k.startsWith('f.') && typeof v === 'string') fields[k.slice(2)] = v;
    const present = fd.getAll('p').filter((v): v is string => typeof v === 'string');
    const km = required(parseIntOrNull(fd.get('km'), 'Kilométrage'), 'Kilométrage');
    const fuel = str(fd, 'fuel');
    if (mode === 'depart') {
      await svc.updateDossier(id, { licenseChecked: on(fd, 'licenseChecked'), idChecked: on(fd, 'idChecked') }, u.email);
      const info: Record<string, string> = {};
      for (const [k, v] of fd.entries()) if (k.startsWith('c.') && typeof v === 'string') info[k.slice(2)] = v;
      if (Object.keys(info).length) await svc.completeCustomer(id, info, u.email);
    }
    // L'état des lieux est enregistré d'abord : si le départ est refusé (paiement, caution…), la saisie n'est pas perdue.
    await svc.saveContractFields(id, fields, u.email, { present });
    if (mode === 'depart') await svc.recordDeparture(id, { km, fuel }, u.email);
    else
      await svc.recordReturn(
        id,
        { km, fuel, notes: fields.ret_obs ?? '', charges: { lateDays: Number(fd.get('lateDaysSeen')) || 0, fuelCents: parseEuros(fd.get('f.dc_carburant'), 'Carburant manquant') ?? 0, otherCents: parseEuros(fd.get('f.dc_autres'), 'Autres frais') ?? 0, otherLabel: str(fd, 'f.dc_autres_motif') } },
        u.email,
      );
    // Photos : rangées dans les pièces du dossier. Un échec ici n'annule pas le départ déjà enregistré.
    let failed = 0;
    const photos = fd.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0).slice(0, 10);
    for (const [i, file] of photos.entries()) {
      try {
        // Nom donné par le parcours : « Rayure porte latérale — côté droit (départ) ».
        await svc.addDocument(id, { kind: 'dommage', name: file.name || `Dommage (${mode === 'depart' ? 'départ' : 'retour'}) ${i + 1}.jpg`, bytes: new Uint8Array(await file.arrayBuffer()) }, u.email);
      } catch {
        failed++;
      }
    }
    // Écran de confirmation : affiché par la page elle-même, une fois le départ (ou le retour) enregistré.
    revalidatePath('/admin', 'layout');
    redirect(`/admin/reservations/${id}/${mode}?ok=1${failed ? `&photos=${failed}` : ''}`);
  });
}

// ── Véhicules ──
function vehicleInput(fd: FormData): svc.VehicleInput {
  const lift = str(fd, 'tailLift');
  const volume = str(fd, 'volumeM3').replace(',', '.');
  if (volume && !/^\d{1,3}(\.\d{1,2})?$/.test(volume)) throw new AppError('Volume : valeur invalide.');
  return {
    name: str(fd, 'name'),
    category: str(fd, 'category') as VehicleCategory,
    confirmed: on(fd, 'confirmed'),
    note: orNull(str(fd, 'note')),
    description: orNull(str(fd, 'description')),
    pricePerDayCents: parseEuros(fd.get('price'), 'Prix par jour'),
    depositCents: parseEuros(fd.get('deposit'), 'Caution'), // vide = inconnue, jamais 0
    includedKmPerDay: parseIntOrNull(fd.get('includedKm'), 'Kilométrage inclus'),
    extraKmCents: parseEuros(fd.get('extraKm'), 'Prix du km supplémentaire'),
    seats: parseIntOrNull(fd.get('seats'), 'Places'),
    fuel: orNull(str(fd, 'fuel')),
    license: orNull(str(fd, 'license')),
    volumeM3: volume ? parseFloat(volume) : null,
    payloadKg: parseIntOrNull(fd.get('payloadKg'), 'Charge utile'),
    tailLift: lift === 'oui' ? true : lift === 'non' ? false : null,
    plate: orNull(str(fd, 'plate').toUpperCase().slice(0, 15)),
  };
}

export async function createVehicleAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const id = str(fd, 'id').toUpperCase();
  try {
    const u = await requireUserForAction('responsable');
    await svc.createVehicle(id, vehicleInput(fd), u.email);
  } catch (e) {
    return failure(e);
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/vehicules/${id}`);
}

export async function updateVehicleAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => await svc.updateVehicle(str(fd, 'id'), vehicleInput(fd), u.email));
}

export async function publishVehicleAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    const publish = str(fd, 'publish') === '1';
    await svc.setVehiclePublished(str(fd, 'id'), publish, u.email);
    revalidatePath('/', 'layout');
    return publish ? 'Véhicule publié.' : 'Véhicule dépublié.';
  });
}

export async function addPhotoAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    await svc.addVehiclePhoto(str(fd, 'id'), { url: str(fd, 'url'), credit: str(fd, 'credit'), license: str(fd, 'license'), sourceUrl: orNull(str(fd, 'sourceUrl')) }, u.email);
    return 'Photo ajoutée.';
  });
}

export async function photoOpAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => await svc.changeVehiclePhoto(str(fd, 'id'), Number(str(fd, 'index')), str(fd, 'op') as 'delete' | 'up' | 'down', u.email));
}

// ── Planning ──
export async function addBlockAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => {
    await svc.addBlock({ vehicleId: str(fd, 'vehicleId'), startUtc: parseParisInput(str(fd, 'debut')), endUtc: parseParisInput(str(fd, 'fin')), reason: str(fd, 'reason') }, u.email);
    return 'Blocage ajouté.';
  });
}

export async function removeBlockAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => await svc.removeBlock(str(fd, 'blockId'), u.email));
}

// ── Paramètres, options, utilisateurs, demandes ──
export async function settingsAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) => {
    const vat = str(fd, 'vat');
    await svc.updateSettings(
      {
        agency: {
          name: str(fd, 'name'),
          legalName: orNull(str(fd, 'legalName')),
          address: str(fd, 'address'),
          zip: str(fd, 'zip'),
          city: str(fd, 'city'),
          phone: orNull(str(fd, 'phone')),
          email: orNull(str(fd, 'email')),
          hours: orNull(str(fd, 'hours')),
          siret: orNull(str(fd, 'siret')),
          mediator: orNull(str(fd, 'mediator')),
        },
        paymentMode: str(fd, 'paymentMode') as 'integral' | 'acompte',
        advancePercent: required(parseIntOrNull(fd.get('advancePercent'), 'Acompte'), 'Acompte'),
        depositAuthLeadDays: required(parseIntOrNull(fd.get('leadDays'), 'Délai'), 'Délai'),
        depositAuthValidityDays: required(parseIntOrNull(fd.get('validityDays'), 'Validité'), 'Validité'),
        prepMinutes: required(parseIntOrNull(fd.get('prepMinutes'), 'Préparation'), 'Préparation'),
        pricesIncludeVat: vat === 'ttc' ? true : vat === 'ht' ? false : null,
        contractTerms: orNull(String(fd.get('contractTerms') ?? '').trim().slice(0, 6000)),
      },
      u.email,
    );
    revalidatePath('/', 'layout');
  });
}

export async function optionAction(_p: ActionState, fd: FormData) {
  return run('responsable', async (u) =>
    await svc.saveOption({ id: orNull(str(fd, 'optionId')), label: str(fd, 'label'), priceCents: parseEuros(fd.get('price'), 'Prix'), mode: str(fd, 'mode') === 'jour' ? 'jour' : 'forfait', active: on(fd, 'active') }, u.email),
  );
}

/** Mode Clerk : attribution du rôle d'un compte existant. */
export async function clerkRoleAction(_p: ActionState, fd: FormData) {
  return run('admin', async (u) => {
    if (!clerkEnabled()) throw new AppError('Clerk n’est pas configuré.');
    const { setClerkRole } = await import('@/lib/clerk-users');
    const role = ROLES.find((r) => r === str(fd, 'role')) ?? null;
    await setClerkRole(str(fd, 'userId'), role, u);
    return role ? 'Rôle attribué.' : 'Accès retiré.';
  });
}

export async function createUserAction(_p: ActionState, fd: FormData) {
  return run('admin', async (u) => {
    if (clerkEnabled()) throw new AppError('Les comptes sont gérés par Clerk.');
    await svc.createUser({ email: str(fd, 'email'), name: str(fd, 'name'), role: str(fd, 'role') as Role, password: String(fd.get('password') ?? '') }, u.email);
    return 'Utilisateur créé.';
  });
}

export async function updateUserAction(_p: ActionState, fd: FormData) {
  return run('admin', async (u) => clerkEnabled() ? Promise.reject(new AppError('Les comptes sont gérés par Clerk.')) : await svc.updateUser(str(fd, 'userId'), { role: str(fd, 'role') as Role, active: on(fd, 'active') }, u));
}

export async function driverRequestStatusAction(_p: ActionState, fd: FormData) {
  return run('agent', async (u) => await svc.markDriverRequest(str(fd, 'requestId'), str(fd, 'status') === 'traitee' ? 'traitee' : 'nouvelle', u.email));
}
