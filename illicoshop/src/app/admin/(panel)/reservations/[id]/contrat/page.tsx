import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/AdminNav';
import { LogoMark } from '@/components/LogoMark';
import { punctuality } from '@/lib/lateness';
import { SignaturePad } from '@/components/SignaturePad';
import { ActionForm, SubmitButton } from '@/components/forms';
import { saveContractAction } from '../../../../actions';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { computeTotals } from '@/lib/finance';
import { CLEANLINESS, EQUIPMENT, FUEL_LEVELS, boxKey } from '@/lib/contract';
import { CATEGORY_LABEL, euro } from '@/lib/format';
import { fmtDateTime, fmtShortDate, fmtShortDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Contrat de location' };

type Saved = Record<string, string>;
/** Marqueur interne (jamais enregistré) : le contrat est signé, les champs d'avant le retour sont figés. */
const LOCK = '__signe';
/** Marqueur interne : le véhicule est parti, l'état des lieux de départ est figé. */
const GONE = '__parti';

/**
 * Valeur connue du dossier, ou champ à remplir à l'écran (ou à la main une fois imprimé) : rien n'est inventé sur un contrat.
 * Un champ vide s'imprime comme une ligne pointillée.
 */
function Fill({ value, wide = false, narrow = false, name, saved, placeholder }: { value?: string | number | null; wide?: boolean; narrow?: boolean; name?: string; saved?: Saved; placeholder?: string }) {
  if (value !== null && value !== undefined && value !== '') return <strong className="font-semibold">{value}</strong>;
  const width = wide ? 'min-w-56' : narrow ? 'min-w-20' : 'min-w-36';
  // Une valeur déjà saisie sur un contrat signé ne se modifie plus (sauf l'état des lieux de retour et le décompte).
  const locked = !!name && (/^(ret_|dc_)/.test(name) ? false : /^dep_/.test(name) ? !!saved?.[GONE] : !!saved?.[LOCK]);
  if (locked && saved?.[name!]) return <strong className="font-semibold">{saved[name!]}</strong>;
  if (!name || locked) return <span className={`inline-block border-b border-dotted border-ink/60 align-baseline ${width} max-w-full`}>&nbsp;</span>;
  return (
    <input
      name={`f.${name}`}
      id={`f-${name}`}
      defaultValue={saved?.[name] ?? ''}
      placeholder={placeholder}
      aria-label={placeholder ?? name.replace(/_/g, ' ')}
      autoComplete="off"
      maxLength={200}
      className={`contract-input ${width}`}
    />
  );
}


const frDate = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : null);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2 py-0.5 print:py-0">
      <dt className="w-28 shrink-0 text-ink/60 sm:w-40 print:w-28">{label}</dt>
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

const MEANS: Record<string, string> = { stripe: 'Carte en ligne', simulation: 'Paiement de démonstration', tpe: 'Carte à l’agence', manuel: 'Règlement à l’agence' };

function Box({ label, group, saved }: { label: string; group: string; saved: Saved }) {
  const name = boxKey(group, label);
  const locked = group.startsWith('ret') ? false : !!saved[GONE];
  return (
    <label className={`inline-flex items-center gap-1.5 whitespace-nowrap ${locked ? '' : 'cursor-pointer'}`}>
      {/* « p » signale au serveur que la case était affichée : décochée, elle doit donc être effacée. */}
      {!locked && <input type="hidden" name="p" value={name} />}
      <input type="checkbox" data-k={name} name={locked ? undefined : `f.${name}`} value="1" defaultChecked={saved[name] === '1'} disabled={locked} className="contract-check" />
      {label}
    </label>
  );
}

function SheetTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="break-after-avoid border-b border-ink pb-1 font-display text-base font-extrabold uppercase">{children}</h2>;
}

function Block({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded border border-ink/25 p-3 print:p-2 ${className}`}>
      <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Schéma du véhicule pour noter les dommages : deux flancs, l'avant, l'arrière et le toit. */
function VehicleSketch() {
  const stroke = { fill: 'none', stroke: '#0c1222', strokeWidth: 1.2, strokeLinejoin: 'round' as const };
  const side = (flip: boolean) => (
    <g transform={flip ? 'translate(150 0) scale(-1 1)' : undefined}>
      <path {...stroke} d="M6 12H92V58H6Z" />
      <path {...stroke} d="M92 22H116L138 44V58H92Z" />
      <path {...stroke} d="M98 27H114L127 41H98Z" />
      <circle {...stroke} cx="30" cy="60" r="9" fill="#fff" />
      <circle {...stroke} cx="118" cy="60" r="9" fill="#fff" />
    </g>
  );
  const label = { fontSize: 7, fill: '#0c1222', textAnchor: 'middle' as const, fontFamily: 'sans-serif' };
  return (
    <svg viewBox="0 0 520 86" className="w-full" role="img" aria-label="Schéma du véhicule : flanc gauche, flanc droit, avant, arrière, toit">
      <g transform="translate(0 0)">
        {side(false)}
        <text x="72" y="82" {...label}>Flanc droit</text>
      </g>
      <g transform="translate(160 0)">
        {side(true)}
        <text x="78" y="82" {...label}>Flanc gauche</text>
      </g>
      <g transform="translate(322 0)">
        <path {...stroke} d="M8 20Q8 12 16 12H48Q56 12 56 20V58H8Z" />
        <path {...stroke} d="M13 20H51V36H13Z" />
        <path {...stroke} d="M11 46H21V52H11ZM43 46H53V52H43Z" />
        <path {...stroke} d="M12 58V66H20V58M44 58V66H52V58" />
        <text x="32" y="82" {...label}>Avant</text>
      </g>
      <g transform="translate(390 0)">
        <path {...stroke} d="M8 12H56V58H8Z" />
        <path {...stroke} d="M32 14V56M12 46H18V52H12ZM46 46H52V52H46Z" />
        <path {...stroke} d="M12 58V66H20V58M44 58V66H52V58" />
        <text x="32" y="82" {...label}>Arrière</text>
      </g>
      <g transform="translate(458 0)">
        <path {...stroke} d="M8 6H52V70H8Z" />
        <path {...stroke} d="M8 22H52" />
        <text x="30" y="82" {...label}>Toit</text>
      </g>
    </svg>
  );
}

/** Colonne de l'état des lieux (départ ou retour) : relevés, équipements, observations et signatures. */
function Inspection({ title, k, saved, at, km, fuel, notes, late }: { title: string; k: 'dep' | 'ret'; saved: Saved; at?: number | null; km?: number | null; fuel?: string | null; notes?: string | null; late?: string | null }) {
  return (
    <Block title={title}>
      <dl>
        <Row label="Date et heure"><Fill value={at ? fmtShortDateTime(at) : null} name={`${k}_date`} saved={saved} placeholder="jj/mm/aaaa hh:mm" /></Row>
        {late && <Row label="Ponctualité"><strong className="font-semibold">{late}</strong></Row>}
        <Row label="Kilométrage"><Fill value={km ?? null} narrow name={`${k}_km`} saved={saved} /> km</Row>
        <Row label="Carburant">
          {fuel ? <Fill value={fuel} /> : <span className="flex flex-wrap gap-x-3 gap-y-1">{FUEL_LEVELS.map((l) => <Box key={l} label={l} group={`${k}_carb`} saved={saved} />)}</span>}
        </Row>
        <Row label="Propreté"><span className="flex flex-wrap gap-x-3 gap-y-1">{CLEANLINESS.map((l) => <Box key={l} label={l} group={k} saved={saved} />)}</span></Row>
      </dl>
      <p className="mt-2 text-ink/60">Équipements et documents présents :</p>
      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {EQUIPMENT.map((l) => <Box key={l} label={l} group={`${k}_eq`} saved={saved} />)}
      </p>
      <p className="mt-2 text-ink/60">Dommages relevés (à reporter sur le schéma) et observations :</p>
      {notes ? (
        <p className="mt-1 whitespace-pre-line">{notes}</p>
      ) : saved[GONE] && k === 'dep' ? (
        <p className="mt-1 min-h-12 font-semibold whitespace-pre-line">{saved.dep_obs}</p>
      ) : (
        <textarea name={`f.${k}_obs`} defaultValue={saved[`${k}_obs`] ?? ''} rows={3} maxLength={1000} aria-label={`Observations ${title.toLowerCase()}`} className="contract-area mt-1" />
      )}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <SignaturePad name={`f.sig_${k}_loueur`} label="Le loueur" initial={saved[`sig_${k}_loueur`]} locked={!!saved[GONE] && k === 'dep'} />
        <SignaturePad name={`f.sig_${k}_locataire`} label="Le locataire" initial={saved[`sig_${k}_locataire`]} locked={!!saved[GONE] && k === 'dep'} />
      </div>
    </Block>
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
  const signed = !!res.contract?.signedAt;
  const saved: Saved = { ...(res.contract?.fields ?? {}), ...(signed ? { [LOCK]: '1' } : {}), ...(res.departure ? { [GONE]: '1' } : {}) };
  const paid = db.payments.filter((p) => p.reservationId === res.id && p.status === 'succeeded').sort((x, y) => x.createdAt - y.createdAt);
  const deposit = db.deposits.filter((d) => d.reservationId === res.id && ['authorized', 'captured'].includes(d.status)).at(-1);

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
    <ActionForm action={saveContractAction} className="" toast>
      <input type="hidden" name="id" value={res.id} />
      <input type="hidden" name="rev" value={res.contract?.filledAt ?? 0} />
      <div className="mb-6 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">Contrat de location</h1>
            <Link href={`/admin/reservations/${res.id}`} className="text-sm underline">
              ← Retour à la réservation {res.number}
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            <SubmitButton className="btn btn-dark">Enregistrer le contrat rempli</SubmitButton>
            <PrintButton>Imprimer / enregistrer en PDF</PrintButton>
          </div>
        </div>
        <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted">
          <strong className="text-ink">Remplissez le contrat directement à l’écran</strong> : cliquez sur une ligne en pointillés pour écrire, cochez les cases, signez au doigt ou à la souris dans les cadres, puis enregistrez. Vous pouvez aussi l’imprimer et le compléter à la main. Les clauses sont un modèle usuel, à faire relire par votre assureur ou votre conseil.
        </p>
        <p className="text-sm">
          {res.contract?.filledAt ? (
            <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
              Version numérique enregistrée le {fmtShortDateTime(res.contract.filledAt)} par {res.contract.filledBy}
            </span>
          ) : (
            <span className="rounded-full bg-paper px-3 py-1 font-semibold text-muted">Aucune version numérique enregistrée pour l’instant</span>
          )}
          {res.contract?.signedAt && <span className="ml-2 rounded-full bg-ink px-3 py-1 font-semibold text-white">Signé le {fmtShortDate(res.contract.signedAt)}</span>}
        </p>
        {signed && (
          <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm">
            <strong>Contrat signé : il est figé.</strong> Seuls l’état des lieux (celui de départ jusqu’au départ du véhicule, puis celui de retour) et le décompte restent modifiables. Pour corriger autre chose, annulez d’abord la signature depuis la fiche de la réservation ; les deux parties devront signer à nouveau.
          </p>
        )}
        {missing.length > 0 && (
          <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm">
            <strong>Informations manquantes</strong> dans le dossier ou les paramètres (à compléter là-bas, ou directement sur le contrat ci-dessous) : {missing.join(' · ')}.
          </p>
        )}
      </div>

      <article className="contract-sheet mx-auto max-w-[210mm] overflow-hidden rounded-sm border border-line bg-white p-4 text-[12px] leading-normal break-words shadow-card sm:p-12 sm:text-[13px]">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b-2 border-ink pb-4 print:pb-2">
          <div className="flex items-center gap-3">
            <LogoMark variant="ink" className="size-12 shrink-0" />
            <div>
              <p className="font-display text-2xl leading-tight font-extrabold tracking-tight">{a.name}</p>
              <p className="text-ink/70">
                {a.address}, {a.zip} {a.city}
              </p>
              <p className="text-ink/70">
                {[a.phone, a.email].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="sm:text-right print:text-right">
            <h2 className="font-display text-lg font-extrabold uppercase sm:text-xl">Contrat de location</h2>
            <p>
              N° <strong>{res.number}</strong>
            </p>
            <p className="text-ink/70">Établi le {fmtShortDate(res.contract?.signedAt ?? Date.now())}</p>
          </div>
        </header>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 print:mt-2 print:grid-cols-2 print:gap-2">
          <Block title="Le loueur">
            <dl>
              <Row label="Raison sociale"><Fill value={a.legalName ?? null} name="loueur_raison" saved={saved} /></Row>
              <Row label="Enseigne"><Fill value={a.name} /></Row>
              <Row label="Adresse"><Fill value={`${a.address}, ${a.zip} ${a.city}`} /></Row>
              <Row label="SIRET"><Fill value={a.siret} name="loueur_siret" saved={saved} /></Row>
              <Row label="Téléphone"><Fill value={a.phone} name="loueur_tel" saved={saved} /></Row>
              <Row label="E-mail"><Fill value={a.email} name="loueur_email" saved={saved} /></Row>
            </dl>
          </Block>
          <Block title="Le locataire (conducteur principal)">
            <dl>
              <Row label="Nom et prénom"><Fill value={c.name} /></Row>
              <Row label="Né(e) le / à"><Fill value={frDate(c.birthDate)} narrow name="loc_naissance" saved={saved} /> à <Fill value={c.birthPlace} narrow name="loc_naissance_lieu" saved={saved} /></Row>
              <Row label="Adresse"><Fill value={c.address} wide name="loc_adresse" saved={saved} /></Row>
              <Row label="Téléphone"><Fill value={c.phone} /></Row>
              <Row label="E-mail"><Fill value={c.email} /></Row>
              <Row label="Permis n°"><Fill value={c.licenseNumber} name="loc_permis" saved={saved} /></Row>
              <Row label="Délivré le / à"><Fill value={frDate(c.licenseDate)} narrow name="loc_permis_date" saved={saved} /> à <Fill value={c.licensePlace} narrow name="loc_permis_lieu" saved={saved} /></Row>
              <Row label="Pièce d’identité n°"><Fill value={c.idNumber} name="loc_identite" saved={saved} /></Row>
            </dl>
          </Block>
        </div>

        <Block title="Conducteur supplémentaire (le cas échéant)" className="mt-4 print:mt-2">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
            Nom et prénom <Fill name="cs_nom" saved={saved} /> Permis n° <Fill name="cs_permis" saved={saved} /> délivré le <Fill narrow name="cs_permis_date" saved={saved} />
          </p>
        </Block>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 print:mt-2 print:grid-cols-2 print:gap-2">
          <Block title="Le véhicule">
            <dl>
              <Row label="Désignation"><Fill value={res.vehicleName} /></Row>
              <Row label="Catégorie"><Fill value={vehicle ? CATEGORY_LABEL[vehicle.category] : null} /></Row>
              <Row label="Immatriculation"><Fill value={vehicle?.plate} name="immat" saved={saved} /></Row>
              <Row label="Référence interne"><Fill value={res.vehicleId} /></Row>
              <Row label="Permis requis"><Fill value={vehicle?.license} narrow name="veh_permis" saved={saved} /></Row>
              <Row label="Carburant"><Fill value={vehicle?.fuel} name="veh_carburant" saved={saved} /></Row>
            </dl>
          </Block>
          <Block title="La location">
            <dl>
              <Row label="Départ prévu"><Fill value={fmtDateTime(res.startUtc)} /></Row>
              <Row label="Retour prévu"><Fill value={fmtDateTime(res.endUtc)} /></Row>
              <Row label="Lieu"><Fill value={`${a.address}, ${a.city}`} /></Row>
              <Row label="Durée facturée"><Fill value={`${q.days} jour${q.days > 1 ? 's' : ''}`} /></Row>
              <Row label="Km inclus"><Fill value={q.includedKm === null ? null : `${q.includedKm} km`} name="km_inclus" saved={saved} /></Row>
              <Row label="Km supplémentaire"><Fill value={q.extraKmCents === null ? null : euro(q.extraKmCents)} name="km_supp" saved={saved} /></Row>
            </dl>
          </Block>
        </div>

        <section className="mt-4 print:mt-2">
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
                    {l.optionId.startsWith('retour_') ? `Frais de retour : ${l.label}` : `Option : ${l.label} (${l.mode === 'jour' ? `${euro(l.unitCents)} / jour` : 'forfait'})`}
                  </td>
                  <td className="py-1 text-right">{euro(l.totalCents)}</td>
                </tr>
              ))}
              <tr className="border-b-2 border-ink font-bold">
                <td className="py-1.5">Total de la location{db.settings.pricesIncludeVat === true ? ' (TTC)' : db.settings.pricesIncludeVat === false ? ' (HT)' : ''}</td>
                <td className="py-1.5 text-right">{euro(t.totalCents)}</td>
              </tr>
              {paid.map((p) => (
                <tr key={p.id} className="text-ink/75">
                  <td className="py-0.5 pl-3">
                    {p.kind === 'refund' ? 'Remboursement' : 'Règlement'} du {fmtShortDate(p.createdAt)} — {MEANS[p.method] ?? p.method}
                    {p.last4 ? ` (carte •••• ${p.last4})` : ''}
                  </td>
                  <td className="py-0.5 text-right">
                    {p.kind === 'refund' ? '− ' : ''}
                    {euro(p.amountCents)}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-1">Déjà réglé à la date du contrat</td>
                <td className="py-1 text-right">{euro(t.netCents)}</td>
              </tr>
              <tr className="font-bold">
                <td className="py-1">Reste à régler avant la remise des clés</td>
                <td className="py-1 text-right">{euro(t.dueCents)}</td>
              </tr>
              <tr className="border-t border-ink/15">
                <td className="py-1">
                  Dépôt de garantie (caution), par empreinte bancaire non débitée — hors prix de la location
                  {deposit ? ` · empreinte enregistrée le ${fmtShortDate(deposit.authorizedAt ?? deposit.createdAt)}` : ''}
                </td>
                <td className="py-1 text-right">
                  <Fill value={res.depositCents === null ? null : euro(res.depositCents)} name="caution" saved={saved} placeholder="montant €" />
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mt-5 print:mt-3">
          <SheetTitle>Conditions particulières</SheetTitle>
          {db.settings.contractTerms ? (
            <p className="mt-2 text-justify leading-snug whitespace-pre-line text-ink/85">{db.settings.contractTerms}</p>
          ) : (
            <dl className="mt-2">
              <Row label="Assureur et n° de police"><Fill wide name="cp_assureur" saved={saved} /></Row>
              <Row label="Franchise dommages"><Fill narrow name="cp_franchise" saved={saved} /> € — franchise vol : <Fill narrow name="cp_franchise_vol" saved={saved} /> €</Row>
              <Row label="Autres conditions"><Fill wide name="cp_autres" saved={saved} /></Row>
            </dl>
          )}
        </section>

        <section className="mt-6 print:mt-3">
          <p className="text-justify leading-snug">
            Le locataire reconnaît avoir reçu le véhicule désigné ci-dessus dans l’état décrit à l’état des lieux de départ, avoir pris connaissance des conditions générales de location jointes au présent contrat et les accepter. Il certifie l’exactitude des informations le concernant.
          </p>
          <p className="mt-2">
            Fait à {a.city}, le <Fill name="fait_le" saved={saved} placeholder="jj/mm/aaaa" />, en deux exemplaires.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-6">
            <SignaturePad name="f.sig_loueur" label="Le loueur" hint="Signature précédée de la mention « Lu et approuvé »" initial={saved.sig_loueur} locked={signed} />
            <SignaturePad name="f.sig_locataire" label="Le locataire" hint="Signature précédée de la mention « Lu et approuvé »" initial={saved.sig_locataire} locked={signed} />
          </div>
        </section>

        <div className="mt-8 print:mt-0 print:break-before-page">
          <SheetTitle>État des lieux — contrat {res.number}</SheetTitle>
          <p className="mt-2 text-ink/70">
            {res.vehicleName} · immatriculation <Fill value={vehicle?.plate ?? saved.immat} narrow /> · établi contradictoirement entre le loueur et le locataire, au départ puis au retour du véhicule.
          </p>
          <section className="mt-3 rounded border border-ink/25 p-3">
            <VehicleSketch />
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-ink/70">
              <span>Reporter chaque défaut sur le schéma :</span>
              <span><strong>R</strong> rayure</span>
              <span><strong>B</strong> bosse ou enfoncement</span>
              <span><strong>C</strong> choc, élément cassé</span>
              <span><strong>F</strong> fissure, impact de vitrage</span>
              <span><strong>M</strong> élément manquant</span>
            </p>
            <p className="mt-1 text-ink/70">Entourer en bleu les défauts constatés au départ, en rouge ceux constatés au retour.</p>
          </section>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 print:mt-2 print:grid-cols-2 print:gap-2">
            <Inspection title="Au départ" k="dep" saved={saved} at={res.departure?.atUtc} km={res.departure?.km} fuel={res.departure?.fuel} />
            <Inspection title="Au retour" k="ret" saved={saved} at={res.return?.atUtc} km={res.return?.km} fuel={res.return?.fuel} notes={res.return?.notes} late={!punctuality(res.return).known ? null : punctuality(res.return).late ? `${punctuality(res.return).text} (prévu le ${fmtShortDateTime(res.endUtc)})` : punctuality(res.return).text} />
          </div>
          <section className="mt-4 rounded border border-ink/25 p-3">
            <h3 className="mb-1 font-sans text-xs font-bold tracking-widest text-ink/60 uppercase">Décompte au retour</h3>
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
              Kilomètres parcourus <Fill narrow name="dc_km" saved={saved} /> km · kilomètres supplémentaires <Fill narrow name="dc_km_supp" saved={saved} /> km, soit <Fill narrow name="dc_km_montant" saved={saved} /> € · carburant manquant <Fill narrow name="dc_carburant" saved={saved} /> € · jours supplémentaires <Fill narrow name="dc_jours" saved={saved} /> € · autres frais <Fill narrow name="dc_autres" saved={saved} /> € · total dû <Fill narrow name="dc_total" saved={saved} /> €
            </p>
          </section>
        </div>

        <div className="mt-8 print:mt-0 print:break-before-page">
          <SheetTitle>Conditions générales de location — contrat {res.number}</SheetTitle>
          <div className="contract-terms mt-1 gap-x-6 print:columns-2 sm:columns-2 [&>section]:break-inside-avoid">
            <Article n={1} title="Objet">
              <p>Le loueur met à la disposition du locataire le véhicule désigné au contrat, pour la durée et au prix indiqués. Le contrat comprend les présentes conditions générales, les conditions particulières et l’état des lieux.</p>
            </Article>
            <Article n={2} title="Conducteur">
              <p>Le véhicule ne peut être conduit que par le locataire et le conducteur supplémentaire inscrits au contrat, titulaires d’un permis en cours de validité correspondant à la catégorie du véhicule, présenté en original avec une pièce d’identité. Le prêt et la sous-location du véhicule sont interdits.</p>
            </Article>
            <Article n={3} title="Durée, prolongation et retard">
              <p>La location est consentie pour la durée indiquée et se compte par tranche de 24 heures à partir de l’heure de départ ; toute tranche commencée est due. Toute prolongation doit être demandée avant l’heure de retour prévue, acceptée par le loueur et réglée. Le véhicule conservé au-delà sans accord est facturé au tarif journalier du contrat, sans préjudice des dommages subis par le loueur, et peut donner lieu à un dépôt de plainte.</p>
            </Article>
            <Article n={4} title="Prix et paiement">
              <p>Le prix est celui détaillé au contrat, fixé au moment de la réservation. Il est réglé en totalité avant la remise des clés. Les sommes dues à l’issue de la location (jours ou kilomètres supplémentaires, carburant manquant, frais) sont exigibles à la restitution. Le carburant, les péages et le stationnement restent à la charge du locataire.</p>
            </Article>
            <Article n={5} title="Dépôt de garantie">
              <p>Le locataire consent une empreinte bancaire du montant indiqué, qui n’est pas débitée. Elle peut être encaissée en tout ou partie, sur justification, en cas de dommage, d’équipement manquant ou de somme restant due. À défaut, elle est libérée après la restitution du véhicule. Le dépôt de garantie ne limite pas la responsabilité du locataire.</p>
            </Article>
            <Article n={6} title="État des lieux">
              <p>L’état du véhicule, son kilométrage et son niveau de carburant sont constatés contradictoirement au départ et au retour. Le locataire signale avant de partir tout défaut qui n’y figurerait pas. S’il n’assiste pas à l’état des lieux de retour, celui établi par le loueur fait foi. Le locataire reste gardien du véhicule jusqu’à la remise des clés en main propre.</p>
            </Article>
            <Article n={7} title="Kilométrage et carburant">
              <p>Lorsqu’un kilométrage inclus est indiqué, les kilomètres parcourus au-delà sont facturés au prix du kilomètre supplémentaire mentionné. Le véhicule est restitué avec le niveau de carburant constaté au départ ; à défaut, le carburant manquant est facturé. Une erreur de carburant est à la charge du locataire.</p>
            </Article>
            <Article n={8} title="Utilisation du véhicule">
              <p>Le locataire utilise le véhicule avec soin, dans le respect du Code de la route, du gabarit et de la charge utile. Sont interdits : la conduite sous l’emprise de l’alcool ou de stupéfiants, le transport de personnes ou de marchandises à titre onéreux, le transport de matières dangereuses ou illicites, le remorquage, la compétition, la circulation hors des voies carrossables et la sortie de France métropolitaine sans accord écrit du loueur. Il est interdit de fumer dans le véhicule.</p>
            </Article>
            <Article n={9} title="Entretien et panne">
              <p>Le locataire vérifie les niveaux et la pression des pneus lors d’une location de longue durée. En cas de voyant d’alerte ou de panne, il arrête le véhicule, prévient le loueur et n’engage aucune réparation sans son accord écrit.</p>
            </Article>
            <Article n={10} title="Assurance et responsabilité">
              <p>Le véhicule est assuré en responsabilité civile. Les autres garanties, les franchises et les exclusions sont celles des conditions particulières. Le locataire répond des dommages et du vol dans la limite de la franchise, sauf dans les cas suivants où il supporte l’intégralité du préjudice : conducteur non autorisé ou sans permis valable, conduite sous l’emprise de l’alcool ou de stupéfiants, dommage intentionnel, fausse déclaration, utilisation interdite, vol avec les clés, défaut de déclaration, et dommages aux parties hautes ou basses dus à une mauvaise appréciation du gabarit lorsqu’ils sont exclus de la garantie. Les biens transportés ne sont pas assurés par le loueur.</p>
            </Article>
            <Article n={11} title="Accident et vol">
              <p>Le locataire prévient immédiatement le loueur. En cas d’accident, il établit un constat amiable et le remet au loueur dans les cinq jours ouvrés. En cas de vol, il dépose plainte dans les deux jours ouvrés et remet le récépissé, les clés et les documents du véhicule.</p>
            </Article>
            <Article n={12} title="Amendes et infractions">
              <p>Le locataire est responsable des infractions commises pendant la location et en supporte les amendes. Le loueur communique son identité aux autorités qui en font la demande.</p>
            </Article>
            <Article n={13} title="Annulation">
              <p>Le droit de rétractation ne s’applique pas à la location de véhicules à date déterminée (article L. 221-28 du Code de la consommation). Les conditions d’annulation sont celles des conditions générales de vente publiées sur le site du loueur, en vigueur au jour de la réservation.</p>
            </Article>
            <Article n={14} title="Données personnelles, litiges et droit applicable">
              <p>Les données du locataire servent à la gestion de la location, conformément à la politique de confidentialité du loueur. Toute réclamation est adressée par écrit au loueur ; le locataire consommateur peut ensuite recourir gratuitement au médiateur de la consommation{a.mediator ? ` (${a.mediator})` : ''}. Le contrat est soumis au droit français.</p>
            </Article>
          </div>
          <p className="mt-4 text-right text-ink/60">
            Paraphes du loueur et du locataire : <Fill narrow /> <Fill narrow />
          </p>
        </div>
      </article>
      <div className="mx-auto mt-5 mb-3 flex max-w-[210mm] flex-wrap justify-end gap-2 print:hidden">
        <SubmitButton className="btn btn-dark">Enregistrer le contrat rempli</SubmitButton>
        <PrintButton>Imprimer / enregistrer en PDF</PrintButton>
      </div>
    </ActionForm>
  );
}
