'use server';

import { redirect } from 'next/navigation';
import { failure, success, type ActionState } from '@/lib/action';
import { ProviderError } from '@/lib/payments/types';
import * as svc from '@/lib/services';
import { parseParisInput } from '@/lib/time';
import { AppError } from '@/lib/types';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export async function createReservationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let token: string;
  try {
    if (fd.get('terms') !== 'on') throw new AppError('Vous devez accepter les conditions de location pour réserver.');
    const res = await svc.createReservation({
      vehicleId: str(fd, 'vehicleId'),
      startUtc: parseParisInput(str(fd, 'debut')),
      endUtc: parseParisInput(str(fd, 'fin')),
      optionIds: fd.getAll('options').map(String),
      customer: { name: str(fd, 'name'), email: str(fd, 'email'), phone: str(fd, 'phone'), licenseNumber: str(fd, 'license') },
      idempotencyKey: str(fd, 'idem') || null,
      source: 'web',
      actor: 'client',
    });
    token = res.token;
  } catch (e) {
    return failure(e);
  }
  // « Réserver et payer » : on enchaîne directement sur la page de paiement sécurisée.
  if (fd.get('intent') === 'pay') {
    let url: string | null = null;
    try {
      url = await svc.startOnlinePayment(token);
    } catch (e) {
      if (!(e instanceof AppError || e instanceof ProviderError)) console.error(e);
    }
    if (url) redirect(url);
    redirect(`/suivi?token=${token}&nouveau=1&erreur=${encodeURIComponent('Votre demande est enregistrée, mais le paiement n’a pas pu démarrer. Vous pouvez payer depuis cette page.')}`);
  }
  redirect(`/suivi?token=${token}&nouveau=1`);
}

/** Le client ajoute un jour à sa location depuis son lien de suivi. */
export async function extendAction(fd: FormData): Promise<void> {
  const token = str(fd, 'token');
  let query: string;
  try {
    const out = await svc.extendReservation({ token }, 1, 'client');
    query = `ok=${encodeURIComponent(`Un jour ajouté à votre location (+${(out.extraCents / 100).toFixed(2).replace('.', ',').replace(',00', '')} €). Vous pouvez le régler ci-dessous.`)}`;
  } catch (e) {
    if (!(e instanceof AppError)) console.error(e);
    query = `erreur=${encodeURIComponent(e instanceof AppError ? e.message : 'La prolongation n’a pas pu être enregistrée.')}`;
  }
  redirect(`/suivi?token=${encodeURIComponent(token)}&${query}`);
}

async function checkout(fd: FormData, start: (token: string) => Promise<string>): Promise<never> {
  const token = str(fd, 'token');
  let url: string;
  try {
    url = await start(token);
  } catch (e) {
    const message = e instanceof AppError || e instanceof ProviderError ? e.message : 'Le paiement est momentanément indisponible.';
    if (!(e instanceof AppError || e instanceof ProviderError)) console.error(e);
    redirect(`/suivi?token=${encodeURIComponent(token)}&erreur=${encodeURIComponent(message)}`);
  }
  redirect(url);
}

export async function payAction(fd: FormData): Promise<void> {
  await checkout(fd, svc.startOnlinePayment);
}

export async function depositAction(fd: FormData): Promise<void> {
  await checkout(fd, svc.startDepositCheckout);
}

/** Page de simulation (démo uniquement) : applique le résultat choisi puis revient sur la page de retour. */
export async function simulateAction(fd: FormData): Promise<void> {
  const outcome = str(fd, 'outcome');
  if (outcome !== 'success' && outcome !== 'refused' && outcome !== 'canceled') throw new AppError('Choix invalide.');
  const returnUrl = await svc.completeSimulation(str(fd, 'sid'), outcome);
  const u = new URL(returnUrl);
  redirect(`${u.pathname}${u.search}`);
}

export async function driverRequestAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    if (str(fd, 'site')) return success('Merci, votre demande a bien été envoyée.'); // champ piège anti-robot
    const date = str(fd, 'date');
    await svc.createDriverRequest({
      name: str(fd, 'name'),
      email: str(fd, 'email'),
      phone: str(fd, 'phone'),
      dateUtc: date ? parseParisInput(`${date}T09:00`) : null,
      from: str(fd, 'from'),
      to: str(fd, 'to'),
      need: str(fd, 'need'),
    });
    return success('Merci, votre demande a bien été envoyée. L’agence vous recontactera.');
  } catch (e) {
    return failure(e);
  }
}
