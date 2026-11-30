import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { AutoRefresh } from '@/components/forms';
import { getStore } from '@/lib/db';
import { euro } from '@/lib/format';
import { findByToken, syncRecord } from '@/lib/services';

export const metadata: Metadata = { title: 'Confirmation du paiement', robots: { index: false, follow: false } };

/**
 * Page de retour du prestataire. Le retour du navigateur ne prouve rien :
 * on affiche uniquement l'état confirmé côté serveur (webhook ou interrogation du prestataire).
 */
export default async function PaymentReturnPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  // Toujours relire à la source : l'état du paiement vient peut-être d'être écrit par une autre instance.
  let db = await getStore().read({ fresh: true });
  const res = findByToken(db, sp.token);
  const find = () => db.payments.find((p) => p.id === sp.rec && p.reservationId === res?.id) ?? db.deposits.find((d) => d.id === sp.rec && d.reservationId === res?.id);
  let rec = res ? find() : undefined;

  if (rec?.status === 'pending') {
    // Webhook en retard ou manqué : on demande directement l'état au prestataire.
    await syncRecord(rec.id).catch(() => false);
    db = await getStore().read({ fresh: true });
    rec = find();
  }

  const isDeposit = !!rec && 'capturedCents' in rec;
  const back = res ? `/suivi?token=${res.token}` : '/suivi';
  let view: { tone: string; icon: 'check' | 'clock' | 'alert'; title: string; text: string };
  if (!res || !rec) view = { tone: 'bg-red-50 text-red-900', icon: 'alert', title: 'Paiement introuvable', text: 'Ce lien de retour n’est pas valide.' };
  else if (rec.status === 'succeeded') view = { tone: 'bg-lime text-ink', icon: 'check', title: 'Paiement confirmé', text: `Nous avons bien reçu ${euro(rec.amountCents)}. Merci !` };
  else if (rec.status === 'authorized' || rec.status === 'captured' || rec.status === 'released')
    view = { tone: 'bg-lime text-ink', icon: 'check', title: 'Caution enregistrée', text: `L’empreinte de ${euro(rec.amountCents)} est autorisée. Cette somme est bloquée mais n’est pas débitée.` };
  else if (rec.status === 'pending') view = { tone: 'bg-white text-ink', icon: 'clock', title: 'Confirmation en cours…', text: 'Nous attendons la confirmation de la banque. Cette page se met à jour toute seule.' };
  else
    view = {
      tone: 'bg-amber-50 text-amber-950',
      icon: 'alert',
      title: isDeposit ? 'Caution non déposée' : 'Paiement non abouti',
      text: 'L’opération a été refusée ou annulée. Aucune somme n’a été débitée. Vous pouvez réessayer depuis votre page de suivi.',
    };

  return (
    <div className="container-page max-w-xl pt-8 sm:pt-16">
      {rec?.status === 'pending' && <AutoRefresh />}
      <div className={`card p-6 text-center sm:p-8 ${view.tone}`} role="status" aria-live="polite">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-ink text-lime">
          <Icon name={view.icon} className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold">{view.title}</h1>
        <p className="mt-2 text-sm leading-relaxed">{view.text}</p>
        {res && (
          <p className="mx-auto mt-5 inline-block rounded-xl bg-ink px-5 py-3 text-left text-white">
            <span className="block text-[11px] font-bold tracking-[0.18em] text-white/50 uppercase">Numéro de réservation</span>
            <span className="font-display text-2xl font-extrabold text-lime">{res.number}</span>
          </p>
        )}
        <Link href={back} className="btn btn-dark mt-6 flex w-full sm:mx-auto sm:w-auto">
          Suivre ma réservation
        </Link>
      </div>
    </div>
  );
}
