import type { Metadata } from 'next';
import { DriverRequestForm } from '@/components/DriverRequestForm';
import { Icon } from '@/components/Icon';
import { todayParis } from '@/lib/period';

export const metadata: Metadata = {
  title: 'Utilitaire avec chauffeur',
  description: 'Demandez un utilitaire avec chauffeur au départ de Colomiers : décrivez votre trajet, l’agence vous répond avec une proposition.',
};

export default function DriverPage() {
  return (
    <>
      <section className="on-dark bg-ink py-14 text-white">
        <div className="container-page max-w-4xl">
          <p className="text-xs font-bold tracking-[0.18em] text-lime uppercase">Avec chauffeur</p>
          <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">On conduit pour vous</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/70">Décrivez votre besoin : l’agence étudie votre demande et vous recontacte avec une proposition. Aucun prix n’est calculé automatiquement, et la demande ne vous engage pas.</p>
        </div>
      </section>
      <div className="container-page max-w-4xl pt-10">
        <div className="card p-6 sm:p-8">
          <DriverRequestForm minDate={todayParis()} />
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <Icon name="lock" className="size-4" /> Vos coordonnées servent uniquement à vous répondre.
        </p>
      </div>
    </>
  );
}
