import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SubmitButton } from '@/components/forms';
import { simulateAction } from '../../../actions';
import { getConfig, paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';
import { euro } from '@/lib/format';

export const metadata: Metadata = { title: 'Simulation de paiement', robots: { index: false, follow: false } };

/** DÉMO UNIQUEMENT : remplace la page du prestataire. Inaccessible dès qu'une clé Stripe est configurée, et toujours en production. */
export default async function SimulationPage({ params }: { params: Promise<{ sid: string }> }) {
  if (getConfig().mode !== 'demo' || paymentProviderName() !== 'simulation') notFound();
  const { sid } = await params;
  const sim = (await getStore().read({ fresh: true })).simSessions.find((s) => s.id === sid);
  if (!sim) notFound();
  const choices = [
    ['success', sim.kind === 'deposit' ? 'Empreinte autorisée' : 'Paiement réussi', 'btn btn-primary'],
    ['refused', 'Carte refusée', 'btn btn-outline'],
    ['canceled', 'Abandon par le client', 'btn btn-outline'],
  ] as const;

  return (
    <div className="container-page max-w-lg pt-14">
      <div className="card border-2 border-dashed border-amber-400 p-8">
        <p className="inline-block rounded-full bg-amber-300 px-3 py-1 text-xs font-bold tracking-wider uppercase">Simulation — démonstration</p>
        <h1 className="mt-4 text-2xl font-extrabold">{sim.kind === 'deposit' ? 'Empreinte de caution' : 'Paiement'} de {euro(sim.amountCents)}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Cette page remplace celle du prestataire de paiement tant qu’aucun compte Stripe n’est configuré. <strong className="text-ink">Aucune carte n’est demandée et aucune somme n’est débitée.</strong> Choisissez le résultat à simuler.
        </p>
        {sim.status === 'done' ? (
          <p className="mt-6 rounded-xl bg-paper px-4 py-3 text-sm font-medium">Cette session de simulation a déjà été utilisée.</p>
        ) : (
          <div className="mt-6 flex flex-col gap-2.5">
            {choices.map(([outcome, label, cls]) => (
              <form key={outcome} action={simulateAction}>
                <input type="hidden" name="sid" value={sim.id} />
                <input type="hidden" name="outcome" value={outcome} />
                <SubmitButton className={`${cls} w-full`}>{label}</SubmitButton>
              </form>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
