import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/AdminNav';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { computeTotals } from '@/lib/finance';
import { euro } from '@/lib/format';
import { fmtDateTime, fmtShortDate } from '@/lib/time';

export const metadata: Metadata = { title: 'Contrat de location' };

/** Valeur connue, ou ligne pointillée à compléter à la main : rien n'est inventé sur un contrat. */
function Fill({ value, wide = false, narrow = false }: { value?: string | number | null; wide?: boolean; narrow?: boolean }) {
  if (value !== null && value !== undefined && value !== '') return <strong className="font-semibold">{value}</strong>;
  return <span className={`inline-block border-b border-dotted border-ink/60 align-baseline ${wide ? 'w-56' : narrow ? 'w-20' : 'w-36'} max-w-full`}>&nbsp;</span>;
}

const frDate = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : null);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2 py-0.5">
      <dt className="w-28 shrink-0 text-ink/60 sm:w-40 print:w-40">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

function Article({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-3">
      <h3 className="font-sans text-[0.95em] font-bold tracking-normal">
        Article {n} — {title}
      </h3>
      <div className="mt-1 space-y-1 text-justify leading-snug text-ink/85">{children}</div>
    </section>
  );
}

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser('agent');
  const { id } = await params;
  const db = await getStore().read();
  const res = db.reservations.find((r) => r.id === id);
  if (!res) notFound();
  const a = db.settings.agency;
  const c = res.customer;
  const vehicle = db.vehicles.find((v) => v.id === res.vehicleId);
  const t = computeTotals(res, db.payments);
  const q = res.quote;

  // Ce qui manque encore pour un contrat complet (affiché à l'écran, jamais imprimé).
  const missing: string[] = [];
  if (!a.legalName) missing.push('raison sociale de l’agence');
  if (!a.siret) missing.push('SIRET');
  if (!a.phone) missing.push('téléphone de l’agence');
  if (!vehicle?.plate) missing.push('immatriculation du véhicule');
  if (!c.address) missing.push('adresse du locataire');
  if (!c.birthDate) missing.push('date de naissance');
  if (!c.licenseNumber || !c.licenseDate) missing.push('numéro et date du permis');
  if (!c.idNumber) missing.push('numéro de pièce d’identité');
  if (res.depositCents === null) missing.push('montant de la caution');
  if (!db.settings.contractTerms) missing.push('conditions particulières (assurance, franchise, annulation…)');

  return (
    <>
      <div className="mb-6 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">Contrat de location</h1>
            <Link href={`/admin/reservations/${res.id}`} className="text-sm underline">
              ← Retour à la réservation {res.number}
            </Link>
          </div>
          <PrintButton>Imprimer / enregistrer en PDF</PrintButton>
        </div>
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong>Modèle à faire valider.</strong> Ce contrat reprend les données du dossier et des clauses usuelles. Il doit être relu et validé par l’agence et son conseil juridique avant d’être utilisé avec des clients : sa conformité légale n’a
          pas été vérifiée par un professionnel du droit.
        </p>
        {missing.length > 0 && (
          <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm">
            <strong>Informations manquantes</strong> (laissées en pointillés, à compléter dans le dossier, les paramètres ou à la main) : {missing.join(' · ')}.
          </p>
        )}
      </div>

      <article className="contract-sheet mx-auto max-w-[210mm] overflow-hidden rounded-sm border border-line bg-white p-4 text-[12px] leading-normal break-words shadow-card sm:p-12 sm:text-[13px]">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b-2 border-ink pb-4">
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight">{a.name}</p>
            <p className="text-ink/70">
              {a.address}, {a.zip} {a.city}
            </p>
          </div>
          <div className="sm:text-right print:text-right">
            <h2 className="font-display text-lg font-extrabold uppercase sm:text-xl">Contrat de location</h2>
            <p>
              N° <strong>{res.number}</strong>
            </p>
            <p className="text-ink/70">Établi le {fmtShortDate(Date.now())}</p>
          </div>
        </header>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2">
          <section className="min-w-0 rounded border border-ink/25 p-3">
            <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">Le loueur</h3>
            <dl>
              <Row label="Raison sociale"><Fill value={a.legalName ?? null} /></Row>
              <Row label="Enseigne"><Fill value={a.name} /></Row>
              <Row label="Adresse"><Fill value={`${a.address}, ${a.zip} ${a.city}`} /></Row>
              <Row label="SIRET"><Fill value={a.siret} /></Row>
              <Row label="Téléphone"><Fill value={a.phone} /></Row>
              <Row label="E-mail"><Fill value={a.email} /></Row>
            </dl>
          </section>
          <section className="min-w-0 rounded border border-ink/25 p-3">
            <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">Le locataire (conducteur)</h3>
            <dl>
              <Row label="Nom et prénom"><Fill value={c.name} /></Row>
              <Row label="Né(e) le / à"><Fill value={frDate(c.birthDate)} narrow /> à <Fill value={c.birthPlace} narrow /></Row>
              <Row label="Adresse"><Fill value={c.address} wide /></Row>
              <Row label="Téléphone"><Fill value={c.phone} /></Row>
              <Row label="E-mail"><Fill value={c.email} /></Row>
              <Row label="Permis n°"><Fill value={c.licenseNumber} /></Row>
              <Row label="Délivré le / à"><Fill value={frDate(c.licenseDate)} narrow /> à <Fill value={c.licensePlace} narrow /></Row>
              <Row label="Pièce d’identité n°"><Fill value={c.idNumber} /></Row>
            </dl>
          </section>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2">
          <section className="min-w-0 rounded border border-ink/25 p-3">
            <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">Le véhicule</h3>
            <dl>
              <Row label="Désignation"><Fill value={res.vehicleName} /></Row>
              <Row label="Immatriculation"><Fill value={vehicle?.plate} /></Row>
              <Row label="Référence interne"><Fill value={res.vehicleId} /></Row>
              <Row label="Km au départ"><Fill value={res.departure?.km} /></Row>
              <Row label="Carburant au départ"><Fill value={res.departure?.fuel} /></Row>
              <Row label="Km au retour"><Fill value={res.return?.km} /></Row>
              <Row label="Carburant au retour"><Fill value={res.return?.fuel} /></Row>
            </dl>
          </section>
          <section className="min-w-0 rounded border border-ink/25 p-3">
            <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">La location</h3>
            <dl>
              <Row label="Départ prévu"><Fill value={fmtDateTime(res.startUtc)} /></Row>
              <Row label="Retour prévu"><Fill value={fmtDateTime(res.endUtc)} /></Row>
              <Row label="Lieu"><Fill value={`${a.address}, ${a.city}`} /></Row>
              <Row label="Durée facturée"><Fill value={`${q.days} jour${q.days > 1 ? 's' : ''}`} /></Row>
              <Row label="Km inclus"><Fill value={q.includedKm === null ? null : `${q.includedKm} km`} /></Row>
              <Row label="Km supplémentaire"><Fill value={q.extraKmCents === null ? null : euro(q.extraKmCents)} /></Row>
            </dl>
          </section>
        </div>

        <section className="mt-4">
          <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">Prix</h3>
          <table className="w-full border-collapse text-left">
            <tbody>
              <tr className="border-b border-ink/15">
                <td className="py-1">
                  Location : {euro(q.pricePerDayCents)} × {q.days} jour{q.days > 1 ? 's' : ''}
                </td>
                <td className="py-1 text-right">{euro(q.rentalCents)}</td>
              </tr>
              {q.lines.map((l) => (
                <tr key={l.optionId} className="border-b border-ink/15">
                  <td className="py-1">
                    Option : {l.label} ({l.mode === 'jour' ? `${euro(l.unitCents)} / jour` : 'forfait'})
                  </td>
                  <td className="py-1 text-right">{euro(l.totalCents)}</td>
                </tr>
              ))}
              <tr className="border-b-2 border-ink font-bold">
                <td className="py-1.5">Total de la location{db.settings.pricesIncludeVat === true ? ' (TTC)' : db.settings.pricesIncludeVat === false ? ' (HT)' : ''}</td>
                <td className="py-1.5 text-right">{euro(t.totalCents)}</td>
              </tr>
              <tr>
                <td className="py-1">Déjà réglé à la date du contrat</td>
                <td className="py-1 text-right">{euro(t.paidGrossCents)}</td>
              </tr>
              <tr>
                <td className="py-1">Reste à régler avant la remise des clés</td>
                <td className="py-1 text-right">{euro(t.dueCents)}</td>
              </tr>
              <tr className="border-t border-ink/15">
                <td className="py-1">Dépôt de garantie (caution), par empreinte bancaire non débitée — hors prix de la location</td>
                <td className="py-1 text-right">
                  <Fill value={res.depositCents === null ? null : euro(res.depositCents)} />
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <h2 className="mt-6 break-after-avoid border-b border-ink pb-1 font-display text-base font-extrabold uppercase print:break-before-page print:mt-0">Conditions générales</h2>
        <Article n={1} title="Objet">
          <p>Le loueur met à la disposition du locataire le véhicule désigné ci-dessus, pour la durée et au prix indiqués. Le locataire reconnaît avoir pris connaissance du présent contrat et l’accepter sans réserve.</p>
        </Article>
        <Article n={2} title="Conducteur">
          <p>Le véhicule ne peut être conduit que par le locataire désigné, titulaire d’un permis de conduire en cours de validité correspondant à la catégorie du véhicule, présenté en original avec une pièce d’identité. Tout autre conducteur doit être accepté par écrit par le loueur. Le prêt et la sous-location du véhicule sont interdits.</p>
        </Article>
        <Article n={3} title="Durée et restitution">
          <p>La location est consentie pour la durée indiquée. Le véhicule est restitué à l’agence, à la date et à l’heure prévues, avec ses clés, ses documents et ses équipements. Chaque tranche de 24 heures commencée est due. Toute prolongation doit être acceptée au préalable par le loueur.</p>
        </Article>
        <Article n={4} title="Prix et paiement">
          <p>Le prix est celui détaillé ci-dessus, fixé au moment de la réservation. La totalité du prix est réglée avant la remise des clés. Les sommes restant dues à l’issue de la location (kilomètres supplémentaires, carburant manquant, frais) sont exigibles à la restitution.</p>
        </Article>
        <Article n={5} title="Dépôt de garantie">
          <p>Le locataire consent une empreinte bancaire du montant indiqué, qui n’est pas débitée. Elle peut être encaissée en tout ou partie en cas de dommage, de manquant ou de somme restant due, sur justification du loueur. À défaut, elle est libérée après la restitution du véhicule. Le dépôt de garantie ne constitue pas une limite de responsabilité.</p>
        </Article>
        <Article n={6} title="Kilométrage et carburant">
          <p>Lorsqu’un kilométrage inclus est indiqué, les kilomètres parcourus au-delà sont facturés au prix du kilomètre supplémentaire mentionné. Le véhicule est restitué avec le niveau de carburant constaté au départ ; à défaut, le carburant manquant est facturé.</p>
        </Article>
        <Article n={7} title="Utilisation du véhicule">
          <p>Le locataire utilise le véhicule avec soin, dans le respect du Code de la route, de la charge utile et de la destination du véhicule. Sont notamment interdits : la conduite sous l’emprise de l’alcool ou de stupéfiants, le transport de personnes à titre onéreux, le transport de matières dangereuses, la participation à des compétitions. Le locataire supporte les amendes, contraventions et péages relatifs à la période de location.</p>
        </Article>
        <Article n={8} title="État du véhicule">
          <p>L’état du véhicule, son kilométrage et son niveau de carburant sont constatés contradictoirement au départ et au retour. Le locataire signale sans délai au loueur toute anomalie, panne ou dommage survenant pendant la location, et n’entreprend aucune réparation sans son accord.</p>
        </Article>
        <Article n={9} title="Assurance, accident et vol">
          <p>Les garanties d’assurance, les franchises et les exclusions applicables sont celles indiquées dans les conditions particulières. En cas d’accident, de vol ou de dégradation, le locataire prévient immédiatement le loueur, établit un constat amiable s’il y a lieu et dépose plainte en cas de vol, puis transmet ces documents au loueur dans les meilleurs délais.</p>
        </Article>
        <Article n={10} title="Données personnelles et droit applicable">
          <p>Les données du locataire sont utilisées pour la gestion de la location, conformément à la politique de confidentialité du loueur. Le présent contrat est soumis au droit français.</p>
        </Article>

        <section className="mt-5">
          <h2 className="border-b border-ink pb-1 font-display text-base font-extrabold uppercase">Conditions particulières</h2>
          {db.settings.contractTerms ? (
            <p className="mt-2 text-justify leading-snug whitespace-pre-line text-ink/85">{db.settings.contractTerms}</p>
          ) : (
            <div className="mt-2 space-y-5 pt-3" aria-label="À compléter">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="border-b border-dotted border-ink/60" />
              ))}
            </div>
          )}
        </section>

        <section className="mt-8">
          <p>
            Fait à {a.city}, le <Fill />, en deux exemplaires.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-6">
            {['Le loueur', 'Le locataire'].map((who) => (
              <div key={who} className="h-32 rounded border border-ink/40 p-3">
                <p className="font-bold">{who}</p>
                <p className="text-xs text-ink/60">Signature précédée de la mention « Lu et approuvé »</p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </>
  );
}
