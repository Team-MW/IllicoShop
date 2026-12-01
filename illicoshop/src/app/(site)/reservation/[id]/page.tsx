import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ReservationForm } from '@/components/ReservationForm';
import { getStore } from '@/lib/db';
import { euroOr } from '@/lib/format';
import { periodQuery, readPeriod } from '@/lib/period';
import { offerFor } from '@/lib/site';
import { fmtDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Réserver', robots: { index: false } };

export default async function ReservationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const db = (await getStore().read());
  const v = db.vehicles.find((x) => x.id === id && x.status === 'publie');
  if (!v) notFound();
  const period = readPeriod(await searchParams);
  const { available, quote } = offerFor(db, v, period);
  // Dates invalides, véhicule pris entre-temps ou sans tarif : retour à la fiche, qui explique pourquoi.
  if (period.error || !available || !quote) redirect(`/vehicule/${v.id}?${periodQuery(period)}`);
  const options = db.options.filter((o) => o.active && o.priceCents !== null).map((o) => ({ id: o.id, label: o.label, mode: o.mode, priceCents: o.priceCents! }));

  return (
    <div className="container-page pt-4 sm:pt-8">
      <nav className="mb-2 text-sm text-muted sm:mb-6" aria-label="Fil d’Ariane">
        <Link href={`/vehicule/${v.id}?${periodQuery(period)}`} className="tap hover:text-ink hover:underline">
          ← {v.name}
        </Link>
      </nav>
      <h1 className="text-3xl font-extrabold sm:text-4xl">Votre réservation</h1>
      <p className="mt-2 mb-8 text-muted">
        {v.name} · du {fmtDateTime(period.startUtc!)} au {fmtDateTime(period.endUtc!)} · retrait à l’agence de Toulouse
      </p>
      <ReservationForm
        vehicleId={v.id}
        debut={period.debut}
        fin={period.fin}
        days={quote.days}
        pricePerDayCents={quote.pricePerDayCents}
        rentalCents={quote.rentalCents}
        depositLabel={euroOr(quote.depositCents)}
        options={options}
        advancePercent={db.settings.paymentMode === 'acompte' ? db.settings.advancePercent : null}
      />
    </div>
  );
}
