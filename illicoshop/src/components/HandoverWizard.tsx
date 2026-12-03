'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { handoverAction, manualPaymentAction, setStatusAction, tpeDepositAction, tpePaymentAction, uploadDocumentAction, waiveDepositAction } from '@/app/admin/actions';
import type { ActionState } from '@/lib/action';
import { IDLE } from '@/lib/action';
import { CLEANLINESS, EQUIPMENT, FUEL_LEVELS, boxKey } from '@/lib/contract';
import { SignaturePad } from './SignaturePad';
import { DocField, PlaceField } from './fields';
import { BIRTH_DATE_MIN, ID_MAX, ID_MIN, LICENSE_DATE_MIN, LICENSE_MAX, LICENSE_MIN, birthDateError, birthDateMax, isValidIdNumber, isValidLicense, licenseDateError, licenseDateMax } from '@/lib/validation';

const euro = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
/** « 12 », « 12,50 » → centimes ; vide ou invalide → 0. */
const cents = (raw: string) => {
  const s = raw.trim().replace(/\s|€/g, '').replace(',', '.');
  return /^\d{1,6}(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : 0;
};

export interface Ready {
  validated: boolean;
  dueCents: number;
  /** Montant de caution prévu (null = à fixer). */
  depositCents: number | null;
  /** ok = empreinte autorisée · none = aucune caution · requested = demandée en ligne, pas encore déposée · expired · missing = à prendre. */
  deposit: 'ok' | 'none' | 'requested' | 'expired' | 'missing';
  /** Le véhicule est encore dehors avec le client précédent. */
  stillOut: { id: string; number: string; customer: string } | null;
}

export interface CustomerInfo {
  licenseNumber: string;
  licenseDate: string;
  licensePlace: string;
  idNumber: string;
  address: string;
  birthDate: string;
  birthPlace: string;
}

export interface HandoverProps {
  mode: 'depart' | 'retour';
  id: string;
  number: string;
  vehicle: string;
  customer: string;
  phone: string;
  /** Départ : ce qui doit être en règle avant de remettre les clés (réglable directement dans le parcours). */
  ready: Ready;
  /** Départ : informations du client déjà connues, à compléter pour le contrat. */
  customerInfo?: CustomerInfo;
  /** Départ : photos du permis et de la pièce d'identité déjà présentes dans le dossier. */
  docPhotos?: { permis: number; identite: number };
  licenseChecked: boolean;
  idChecked: boolean;
  /** Le contrat est déjà signé (sur papier ou à l'écran) : inutile de le refaire signer. */
  contractSigned: boolean;
  /** Retour : relevés du départ, pour comparer. */
  departureKm: number | null;
  departureFuel: string | null;
  includedKm: number | null;
  extraKmCents: number | null;
  /** Retour : jours de retard constatés à l'ouverture du parcours, et tarif journalier du contrat. */
  lateDays: number;
  /** Retour : heure prévue (déjà mise en forme) et retard constaté à l'ouverture du parcours (null = à l'heure). */
  plannedEndLabel?: string;
  late?: { label: string; days: number; feeCents: number; inGrace: boolean } | null;
  pricePerDayCents: number;
  /** Saisie déjà enregistrée dans le contrat (reprise d'un parcours interrompu). */
  saved: Record<string, string>;
  /** Version du contrat enregistrée sur le serveur : un brouillon plus ancien que cette version est ignoré. */
  rev: number;
}

/** Réduit une photo de téléphone (souvent 5 à 10 Mo) à une image légère avant l'envoi. */
async function shrink(file: File, maxSide = 1100, quality = 0.62): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  } catch {
    return null;
  }
}

/** Tour du véhicule : une face par écran, dans l'ordre où l'on marche autour. */
const ZONES = [
  { id: 'avant', label: 'Avant', look: 'Pare-chocs, capot, pare-brise, phares, plaque.' },
  { id: 'droit', label: 'Côté droit', look: 'Portes, porte latérale, rétroviseur, bas de caisse, roues.' },
  { id: 'arriere', label: 'Arrière', look: 'Portes arrière, pare-chocs, feux, seuil de chargement.' },
  { id: 'gauche', label: 'Côté gauche', look: 'Porte conducteur, rétroviseur, bas de caisse, roues.' },
  { id: 'interieur', label: 'Intérieur', look: 'Sièges, tableau de bord, plancher et parois de la zone de chargement.' },
] as const;
type ZoneId = (typeof ZONES)[number]['id'];
type ZoneState = { s: '' | 'ok' | 'ko'; note: string };

/** Dessin de la face à contrôler, pour que le vendeur sache où regarder. */
function ZoneSketch({ zone }: { zone: ZoneId }) {
  const st = { fill: '#fff', stroke: '#0c1222', strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const side = (
    <>
      <path {...st} d="M10 20H128V84H10Z" />
      <path {...st} d="M128 36H162L192 66V84H128Z" />
      <path {...st} d="M136 43H158L177 62H136Z" fill="#d4f53c" />
      <path {...st} d="M70 26V78" fill="none" />
      <circle {...st} cx="44" cy="86" r="13" />
      <circle {...st} cx="162" cy="86" r="13" />
    </>
  );
  return (
    <svg viewBox="0 0 202 106" className="mx-auto block h-32 w-auto max-w-full" aria-hidden="true">
      {zone === 'droit' && side}
      {zone === 'gauche' && <g transform="translate(202 0) scale(-1 1)">{side}</g>}
      {zone === 'avant' && (
        <g transform="translate(51 0)">
          <path {...st} d="M10 30Q10 14 26 14H74Q90 14 90 30V84H10Z" />
          <path {...st} d="M18 28H82V52H18Z" fill="#d4f53c" />
          <path {...st} d="M15 64H31V74H15ZM69 64H85V74H69Z" />
          <path {...st} d="M38 68H62" fill="none" />
          <path {...st} d="M16 84V96H30V84M70 84V96H84V84" />
        </g>
      )}
      {zone === 'arriere' && (
        <g transform="translate(51 0)">
          <path {...st} d="M10 14H90V84H10Z" />
          <path {...st} d="M50 16V82" fill="none" />
          <path {...st} d="M14 62H22V74H14ZM78 62H86V74H78Z" fill="#d4f53c" />
          <path {...st} d="M44 48V54M56 48V54" fill="none" />
          <path {...st} d="M16 84V96H30V84M70 84V96H84V84" />
        </g>
      )}
      {zone === 'interieur' && (
        <g transform="translate(41 4)">
          <path {...st} d="M6 8H114V92H6Z" />
          <path {...st} d="M6 36H114" fill="none" />
          <path {...st} d="M16 14H40V30H16ZM48 14H72V30H48ZM80 14H104V30H80Z" fill="#d4f53c" />
          <circle {...st} cx="28" cy="22" r="5" fill="none" />
        </g>
      )}
    </svg>
  );
}

/** Un point de contrôle de la première étape : vert quand c'est en règle, orange avec l'action à faire sinon. */
function Check({ done, title, children }: { done: boolean; title: string; children?: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border-2 px-4 py-3 ${done ? 'border-ink/15 bg-lime/20' : 'border-amber-400 bg-amber-50'}`}>
      <p className="flex items-center gap-3 text-base font-bold">
        {done ? (
          <Tick on />
        ) : (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-sm font-bold text-white" aria-hidden="true">
            !
          </span>
        )}
        {title}
      </p>
      {children}
    </div>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${on ? 'border-ink bg-ink text-lime' : 'border-line text-transparent'}`} aria-hidden="true">
      ✓
    </span>
  );
}

/** Grande case à cocher, facile à toucher du pouce. */
function Toggle({ name, label, hint, checked, onChange, value = '1' }: { name: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; value?: string }) {
  return (
    <label className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 transition ${checked ? 'border-ink bg-lime/25' : 'border-line bg-white'}`}>
      <input type="checkbox" name={name} value={value} checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <Tick on={checked} />
      <span className="min-w-0">
        <span className="block text-base font-bold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * Départ ou retour d'un véhicule, étape par étape, pensé pour être fait au téléphone à côté du véhicule.
 * Toute la saisie vit dans un seul formulaire : les étapes masquées restent dans la page et sont envoyées ensemble à la fin.
 */
export function HandoverWizard(p: HandoverProps) {
  const dep = p.mode === 'depart';
  const k = dep ? 'dep' : 'ret';
  const [state, formAction, pending] = useActionState(handoverAction, IDLE);
  const router = useRouter();
  const r = p.ready;
  const readyOk = r.validated && r.dueCents === 0 && (r.deposit === 'ok' || r.deposit === 'none') && !r.stillOut;
  // Étapes préalables affichées seulement si elles étaient à faire à l'ouverture : le chemin reste le même jusqu'au bout,
  // une étape réglée en cours de route reste visible (cochée) quand on revient en arrière.
  const [pre] = useState(() => ({
    validation: dep && !r.validated,
    encaissement: dep && r.dueCents > 0,
    caution: dep && !(r.deposit === 'ok' || r.deposit === 'none'),
    vehicule: dep && !!r.stillOut,
  }));
  const ci = p.customerInfo;
  const [info, setInfo] = useState<CustomerInfo>(() => ({ licenseNumber: ci?.licenseNumber ?? '', licenseDate: ci?.licenseDate ?? '', licensePlace: ci?.licensePlace ?? '', idNumber: ci?.idNumber ?? '', address: ci?.address ?? '', birthDate: ci?.birthDate ?? '', birthPlace: ci?.birthPlace ?? '' }));
  const setI = (k: keyof CustomerInfo, v: string) => setInfo((cur) => ({ ...cur, [k]: v }));
  // Contrôles affichés sous chaque champ dès qu'il est rempli (un champ vide obligatoire bloque simplement « Valider et continuer »).
  const infoErrors: Partial<Record<keyof CustomerInfo, string>> = {
    ...(info.licenseNumber && !isValidLicense(info.licenseNumber) ? { licenseNumber: `Lettres et chiffres, de ${LICENSE_MIN} à ${LICENSE_MAX} caractères.` } : {}),
    ...(info.idNumber && !isValidIdNumber(info.idNumber) ? { idNumber: `Lettres et chiffres, de ${ID_MIN} à ${ID_MAX} caractères.` } : {}),
    ...(info.birthDate && birthDateError(info.birthDate) ? { birthDate: birthDateError(info.birthDate)! } : {}),
    ...(info.licenseDate && licenseDateError(info.licenseDate, info.birthDate) ? { licenseDate: licenseDateError(info.licenseDate, info.birthDate)! } : {}),
    ...(info.address && info.address.trim().length < 8 ? { address: 'Adresse incomplète : numéro, rue, code postal et ville.' } : {}),
  };
  const infoOk = !!info.licenseNumber && !!info.idNumber && !!info.birthDate && !!info.licenseDate && info.address.trim().length >= 8 && Object.keys(infoErrors).length === 0;
  // Actions rapides de la première étape (valider, encaisser, caution) : envoyées à part, sans quitter le parcours.
  const [quickAction, setQuickBusy] = useState<string | null>(null);
  // Après une action, l'écran se met à jour avec les données du serveur : les boutons restent bloqués le temps de cette mise à jour.
  const [refreshing, startRefresh] = useTransition();
  const quickBusy = quickAction ?? (refreshing ? 'maj' : null);
  const [quickMsg, setQuickMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const quick = (key: string, action: (prev: ActionState, fd: FormData) => Promise<ActionState>, data: Record<string, string>) => {
    const fd = new FormData();
    fd.set('id', p.id);
    for (const [k2, v] of Object.entries(data)) fd.set(k2, v);
    setQuickBusy(key);
    setQuickMsg(null);
    startTransition(async () => {
      const res = await action(IDLE, fd);
      setQuickMsg({ ok: res.ok, text: res.message });
      setQuickBusy(null);
      if (res.ok) startRefresh(() => router.refresh());
    });
  };
  // Photos du permis et de la pièce d'identité : prises à l'étape « Papiers du client », envoyées tout de suite
  // dans les pièces privées du dossier (elles ne dépendent donc pas de la suite du parcours).
  const [docShots, setDocShots] = useState<Record<'permis' | 'identite', string[]>>({ permis: [], identite: [] });
  const [docBusy, setDocBusy] = useState<'permis' | 'identite' | null>(null);
  const [docError, setDocError] = useState('');
  const [docAtOpen] = useState(() => ({ permis: p.docPhotos?.permis ?? 0, identite: p.docPhotos?.identite ?? 0 }));
  const docCount = (k: 'permis' | 'identite') => docShots[k].length + docAtOpen[k];
  const shootDoc = async (k: 'permis' | 'identite', files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setDocBusy(k);
    setDocError('');
    const blob = await shrink(file, 1800, 0.82);
    if (!blob) {
      setDocError('La photo n’a pas pu être lue. Réessayez.');
      setDocBusy(null);
      return;
    }
    const side = docShots[k].length === 0 && !docAtOpen[k] ? 'recto' : 'verso';
    const fd = new FormData();
    fd.set('id', p.id);
    fd.set('kind', k);
    fd.set('file', new File([blob], `${k === 'permis' ? 'Permis de conduire' : 'Pièce d’identité'} — ${side}.jpg`, { type: 'image/jpeg' }));
    const res = await uploadDocumentAction(IDLE, fd);
    if (res.ok) {
      setDocShots((cur) => ({ ...cur, [k]: [...cur[k], URL.createObjectURL(blob)] }));
      if (k === 'permis') setLicense(true);
      else setIdDoc(true);
    } else setDocError(res.message);
    setDocBusy(null);
  };
  const [payMeans, setPayMeans] = useState<'tpe' | 'especes' | 'cheque' | 'virement'>('tpe');
  const [payRef, setPayRef] = useState('');
  const [payLast4, setPayLast4] = useState('');
  const [depAmount, setDepAmount] = useState(r.depositCents ? String(r.depositCents / 100).replace('.', ',') : '');
  const [depRef, setDepRef] = useState('');
  const [depLast4, setDepLast4] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const had = (key: string) => p.saved[key] === '1';
  const [step, setStep] = useState(0);
  const [license, setLicense] = useState(p.licenseChecked);
  const [idDoc, setIdDoc] = useState(p.idChecked);
  const [km, setKm] = useState(p.saved[`${k}_km`] ?? '');
  const [fuel, setFuel] = useState<string>(FUEL_LEVELS.find((l) => had(boxKey(`${k}_carb`, l))) ?? '');
  const [clean, setClean] = useState<string[]>(CLEANLINESS.filter((l) => had(boxKey(k, l))));
  const [equip, setEquip] = useState<string[]>(EQUIPMENT.filter((l) => had(boxKey(`${k}_eq`, l))));
  // Tour du véhicule : pour chaque face, « rien à signaler » ou un défaut décrit (reprise de la saisie enregistrée).
  const [zones, setZones] = useState<Record<ZoneId, ZoneState>>(() => {
    const init = {} as Record<ZoneId, ZoneState>;
    for (const z of ZONES) {
      const v = p.saved[`${k}_z_${z.id}`] ?? '';
      // « voir photo » : la photo n'a pas été gardée (parcours interrompu), il faudra la reprendre ou décrire le défaut.
      init[z.id] = v === 'RAS' ? { s: 'ok', note: '' } : v === 'voir photo' ? { s: 'ko', note: '' } : v ? { s: 'ko', note: v } : { s: '', note: '' };
    }
    return init;
  });
  const setZone = (id: ZoneId, patch: Partial<ZoneState>) => setZones((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  const [photos, setPhotos] = useState<{ blob: Blob; url: string; zone: ZoneId }[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [sigClient, setSigClient] = useState(p.saved[`sig_${k}_locataire`] ?? '');
  const [sigAgency, setSigAgency] = useState(p.saved[`sig_${k}_loueur`] ?? '');
  // Après reprise d'un brouillon, les cadres de signature sont recréés avec le tracé retrouvé.
  const [sigKey, setSigKey] = useState(0);
  const [fuelFee, setFuelFee] = useState(p.saved.dc_carburant ?? '');
  const [chargeLate, setChargeLate] = useState(true);
  const [otherWhy, setOtherWhy] = useState(p.saved.dc_autres_motif ?? '');
  const [otherFee, setOtherFee] = useState(p.saved.dc_autres ?? '');

  const kmNum = /^\d{1,7}$/.test(km) ? Number(km) : null;
  const kmOk = kmNum !== null && (dep || p.departureKm === null || kmNum >= p.departureKm);
  const driven = !dep && kmNum !== null && p.departureKm !== null ? kmNum - p.departureKm : null;
  const extraKm = driven !== null && p.includedKm !== null ? Math.max(0, driven - p.includedKm) : null;
  const extraKmFee = extraKm !== null && p.extraKmCents !== null ? extraKm * p.extraKmCents : 0;
  const lateFee = !dep && chargeLate ? (p.late?.feeCents ?? p.lateDays * p.pricePerDayCents) : 0;
  const totalDue = extraKmFee + lateFee + cents(fuelFee) + cents(otherFee);
  const zonePhotos = (id: ZoneId) => photos.filter((ph) => ph.zone === id);
  const zoneOk = (id: ZoneId) => zones[id].s === 'ok' || (zones[id].s === 'ko' && (zones[id].note.trim().length > 0 || zonePhotos(id).length > 0));
  const defects = ZONES.filter((z) => zones[z.id].s === 'ko');
  // Texte repris tel quel sur l'état des lieux imprimable.
  const obs = defects.length
    ? defects.map((z) => `${z.label} : ${zones[z.id].note.trim() || 'voir photo'}${zonePhotos(z.id).length ? ` (${zonePhotos(z.id).length} photo${zonePhotos(z.id).length > 1 ? 's' : ''})` : ''}`).join(' · ').slice(0, 1000)
    : dep
      ? 'Aucun dommage constaté.'
      : 'Aucun nouveau dommage constaté.';
  const zoneSteps = ZONES.map((z) => ({
    id: z.id as string,
    title: z.label,
    help: dep ? z.look : `${z.look}${p.saved[`dep_z_${z.id}`] && p.saved[`dep_z_${z.id}`] !== 'RAS' ? ` Au départ : ${p.saved[`dep_z_${z.id}`]}` : ' Rien n’était signalé au départ.'}`,
    ok: zoneOk(z.id),
    why: zones[z.id].s === 'ko' ? 'Décrivez le défaut ou prenez-le en photo.' : 'Choisissez « Rien à signaler » ou « Il y a un défaut ».',
  }));

  type Step = { id: string; title: string; help: string; ok: boolean; why?: string };
  const steps: Step[] = dep
    ? [
        ...(pre.validation ? [{ id: 'validation', title: 'Valider la réservation', help: 'Le client reçoit son e-mail de confirmation à la validation.', ok: r.validated, why: 'Touchez « Valider la réservation ».' }] : []),
        ...(pre.encaissement ? [{ id: 'encaissement', title: 'Encaisser la location', help: 'La location doit être réglée avant de remettre les clés.', ok: r.dueCents === 0, why: 'Enregistrez le paiement ci-dessus.' }] : []),
        ...(pre.caution ? [{ id: 'caution', title: 'Caution', help: 'Prenez l’empreinte au terminal, ou indiquez qu’il n’y a pas de caution.', ok: r.deposit === 'ok' || r.deposit === 'none', why: 'Enregistrez la caution ou choisissez « Pas de caution ».' }] : []),
        ...(pre.vehicule ? [{ id: 'vehicule', title: 'Véhicule disponible ?', help: 'Le véhicule doit être rentré de la location précédente.', ok: !r.stillOut, why: 'Faites d’abord le retour de la location précédente.' }] : []),
        { id: 'client', title: 'Papiers du client', help: 'Touchez chaque pièce pour la prendre en photo : elle est alors cochée « Original vérifié » (décochez si l’original pose problème).', ok: license && idDoc && docCount('permis') > 0 && docCount('identite') > 0, why: docCount('permis') > 0 && docCount('identite') > 0 ? 'Cochez « Original vérifié » pour les deux pièces.' : 'Prenez en photo le permis et la pièce d’identité.' },
        { id: 'infos', title: 'Informations du client', help: 'Recopiez-les depuis le permis et la pièce d’identité : elles figurent sur le contrat.', ok: infoOk, why: Object.keys(infoErrors).length ? 'Corrigez les champs en rouge.' : 'Complétez les champs marqués d’un astérisque.' },
        { id: 'km', title: 'Kilométrage', help: 'Relevez le compteur du véhicule.', ok: kmOk, why: 'Saisissez le kilométrage affiché au compteur.' },
        { id: 'carburant', title: 'Carburant', help: 'Niveau de la jauge au départ.', ok: !!fuel, why: 'Choisissez le niveau de carburant.' },
        { id: 'etat', title: 'Propreté et équipements', help: 'Cochez ce qui est présent et en ordre.', ok: true },
        ...zoneSteps,
        { id: 'signatures', title: 'Signatures', help: p.contractSigned ? 'Le client et vous signez l’état des lieux de départ.' : 'Le client et vous signez le contrat et l’état des lieux de départ.', ok: !!sigClient && !!sigAgency, why: 'Les deux signatures sont nécessaires.' },
        { id: 'recap', title: 'Vérification', help: 'Relisez avant de valider le départ.', ok: true },
      ]
    : [
        { id: 'heure', title: 'Heure de retour', help: p.plannedEndLabel ? `Retour prévu le ${p.plannedEndLabel}.` : '', ok: true },
        { id: 'km', title: 'Kilométrage', help: p.departureKm === null ? 'Relevez le compteur.' : `Au départ : ${p.departureKm.toLocaleString('fr-FR')} km.`, ok: kmOk, why: kmNum !== null && p.departureKm !== null && kmNum < p.departureKm ? 'Le kilométrage de retour ne peut pas être inférieur à celui du départ.' : 'Saisissez le kilométrage affiché au compteur.' },
        { id: 'carburant', title: 'Carburant', help: p.departureFuel ? `Au départ : ${p.departureFuel}.` : 'Niveau de la jauge au retour.', ok: !!fuel, why: 'Choisissez le niveau de carburant.' },
        { id: 'etat', title: 'Propreté et équipements', help: 'Cochez ce qui est rendu et en ordre.', ok: true },
        ...zoneSteps,
        { id: 'decompte', title: 'Décompte', help: 'Ce que le client doit en plus, s’il y a lieu.', ok: true },
        { id: 'signatures', title: 'Signatures', help: 'Le client et vous signez l’état des lieux de retour.', ok: !!sigClient && !!sigAgency, why: 'Les deux signatures sont nécessaires.' },
        { id: 'recap', title: 'Vérification', help: 'Relisez avant de valider le retour.', ok: true },
      ];
  const current = steps[step];
  const last = step === steps.length - 1;
  const firstBad = steps.findIndex((s) => !s.ok);

  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' });
    setQuickMsg(null); // chaque écran repart sans le message de l'écran précédent
  }, [step]);

  // Brouillon gardé sur ce téléphone : si le vendeur quitte l'écran (appel, fiche à consulter), il reprend où il en était.
  // Les photos ne sont pas gardées (trop lourdes) ; tout le reste l'est. Le brouillon est effacé une fois le parcours validé.
  const draftKey = `illico-parcours:${p.id}:${p.mode}`;
  const restored = useRef(false);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const dft = JSON.parse(raw);
        // Le contrat a été modifié ailleurs depuis ce brouillon : on repart de la version enregistrée.
        if (dft.rev !== p.rev) throw new Error('brouillon périmé');
        if (typeof dft.km === 'string') setKm(dft.km);
        if (typeof dft.fuel === 'string') setFuel(dft.fuel);
        if (Array.isArray(dft.clean)) setClean(dft.clean);
        if (Array.isArray(dft.equip)) setEquip(dft.equip);
        if (dft.zones && typeof dft.zones === 'object') setZones((z) => ({ ...z, ...dft.zones }));
        if (typeof dft.license === 'boolean') setLicense(dft.license || p.licenseChecked);
        if (typeof dft.idDoc === 'boolean') setIdDoc(dft.idDoc || p.idChecked);
        if (typeof dft.fuelFee === 'string') setFuelFee(dft.fuelFee);
        if (typeof dft.otherFee === 'string') setOtherFee(dft.otherFee);
        if (dft.info && typeof dft.info === 'object') setInfo((cur) => ({ ...cur, ...dft.info }));
        if (typeof dft.step === 'string') {
          const i = steps.findIndex((st) => st.id === dft.step);
          if (i >= 0) setStep(i);
        }
        if (typeof dft.sigClient === 'string' || typeof dft.sigAgency === 'string') setSigKey((n) => n + 1);
        if (typeof dft.sigClient === 'string') setSigClient(dft.sigClient);
        if (typeof dft.sigAgency === 'string') setSigAgency(dft.sigAgency);
      }
    } catch {
      /* stockage indisponible (navigation privée) : on continue sans brouillon */
    }
    restored.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!restored.current) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ rev: p.rev, step: steps[step]?.id, km, fuel, clean, equip, zones, license, idDoc, fuelFee, otherFee, sigClient, sigAgency, info }));
    } catch {
      /* quota ou stockage indisponible */
    }
  }, [draftKey, step, km, fuel, clean, equip, zones, license, idDoc, fuelFee, otherFee, sigClient, sigAgency, info]);
  // Libère les aperçus de photos en quittant la page.
  useEffect(() => () => photos.forEach((ph) => URL.revokeObjectURL(ph.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [photoError, setPhotoError] = useState('');
  const addPhotos = async (files: FileList | null, zone: ZoneId) => {
    if (!files?.length) return;
    setPhotoBusy(true);
    setPhotoError('');
    for (const file of Array.from(files)) {
      const blob = await shrink(file);
      if (!blob) {
        setPhotoError('Cette photo n’a pas pu être lue. Réessayez, ou décrivez le défaut par écrit.');
        continue;
      }
      // Limites vérifiées au moment de l'ajout (une photo a pu être retirée pendant la préparation) :
      // 2 par face, 10 en tout, et un envoi total qui reste léger même en 4G.
      setPhotos((list) => {
        if (list.length >= 10 || list.filter((ph) => ph.zone === zone).length >= 2) return list;
        if (list.reduce((sum, ph) => sum + ph.blob.size, 0) + blob.size > 3_200_000) {
          setPhotoError('Trop de photos pour un seul envoi : retirez-en une, ou ajoutez le reste depuis la fiche.');
          return list;
        }
        return [...list, { blob, url: URL.createObjectURL(blob), zone }];
      });
    }
    setPhotoBusy(false);
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Garde-fou : rien n'est envoyé tant que l'on n'est pas sur le dernier écran, tout rempli.
    if (!last || firstBad !== -1 || pending) return;
    const fd = new FormData(e.currentTarget);
    // Nom lisible dans les pièces du dossier : ce qu'on voit, où, et à quel moment.
    for (const z of ZONES) {
      const mine = zonePhotos(z.id);
      const what = zones[z.id].note.trim().replace(/\s+/g, ' ').slice(0, 60) || (dep ? 'Défaut' : 'Nouveau dommage');
      mine.forEach((ph, i) => fd.append('photos', new File([ph.blob], `${what.charAt(0).toUpperCase()}${what.slice(1)} — ${z.label.toLowerCase()} (${dep ? 'départ' : 'retour'})${mine.length > 1 ? ` ${i + 1}` : ''}.jpg`, { type: 'image/jpeg' })));
    }
    // Le brouillon n'est effacé qu'une fois le départ (ou le retour) réellement enregistré : voir l'écran de confirmation.
    startTransition(() => formAction(fd));
  };

  const show = (id: string) => ({ hidden: current.id !== id, 'aria-hidden': current.id !== id });
  const panel = 'space-y-3';
  const recapRow = (label: string, value: React.ReactNode, stepId: string) => (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex items-center gap-2 text-right text-sm font-semibold">
        {value}
        <button type="button" onClick={() => setStep(steps.findIndex((s) => s.id === stepId))} className="text-xs font-semibold text-muted underline">
          Modifier
        </button>
      </dd>
    </div>
  );

  return (
    <form ref={form} action={formAction} onSubmit={submit} className="handover mx-auto max-w-lg pb-52" noValidate>
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="mode" value={p.mode} />
      {dep && (Object.keys(info) as (keyof CustomerInfo)[]).map((k2) => <input key={k2} type="hidden" name={`c.${k2}`} value={info[k2]} />)}
      <input type="hidden" name="km" value={km} />
      <input type="hidden" name="fuel" value={fuel} />
      <input type="hidden" name={`f.${k}_km`} value={km} />
      <input type="hidden" name={`f.${k}_obs`} value={obs} />
      {ZONES.map((z) => (
        <input key={z.id} type="hidden" name={`f.${k}_z_${z.id}`} value={zones[z.id].s === 'ok' ? 'RAS' : zones[z.id].s === 'ko' ? (zones[z.id].note.trim() || 'voir photo').slice(0, 190) : ''} />
      ))}
      {/* Cases du contrat : « p » dit au serveur que la case était proposée, pour qu'une case décochée soit bien effacée. */}
      {FUEL_LEVELS.map((l) => (
        <span key={l}>
          <input type="hidden" name="p" value={boxKey(`${k}_carb`, l)} />
          {fuel === l && <input type="hidden" name={`f.${boxKey(`${k}_carb`, l)}`} value="1" />}
        </span>
      ))}
      {CLEANLINESS.map((l) => (
        <input key={l} type="hidden" name="p" value={boxKey(k, l)} />
      ))}
      {EQUIPMENT.map((l) => (
        <input key={l} type="hidden" name="p" value={boxKey(`${k}_eq`, l)} />
      ))}
      {/* Départ : les mêmes signatures valent pour le contrat s'il n'est pas déjà signé. */}
      {dep && !p.contractSigned && (
        <>
          <input type="hidden" name="f.sig_locataire" value={sigClient} />
          <input type="hidden" name="f.sig_loueur" value={sigAgency} />
          <input type="hidden" name="f.fait_le" value={new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' }).format(new Date())} />
        </>
      )}
      {!dep && (
        <>
          <input type="hidden" name="f.dc_km" value={driven ?? ''} />
          <input type="hidden" name="f.dc_km_supp" value={extraKm ?? ''} />
          <input type="hidden" name="f.dc_km_montant" value={extraKmFee ? (extraKmFee / 100).toFixed(2).replace('.', ',') : ''} />
          <input type="hidden" name="f.dc_total" value={totalDue ? (totalDue / 100).toFixed(2).replace('.', ',') : ''} />
          <input type="hidden" name="f.dc_jours" value={lateFee ? (lateFee / 100).toFixed(2).replace('.', ',') : ''} />
          <input type="hidden" name="lateDaysSeen" value={chargeLate ? p.lateDays : 0} />
        </>
      )}

      <div ref={top} className="scroll-mt-4 lg:scroll-mt-8">
        <div className="flex items-center justify-between gap-3">
          <Link href={`/admin/reservations/${p.id}`} className="text-sm font-semibold underline">
            ← Quitter
          </Link>
          <p className="text-sm font-semibold text-muted">
            {dep ? 'Départ' : 'Retour'} · étape {step + 1} sur {steps.length}
          </p>
        </div>
        <div className="mt-2 flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-label="Avancement">
          {steps.map((s, i) => (
            <span key={s.id} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-ink' : i === step ? 'bg-lime-deep' : 'bg-line'}`} />
          ))}
        </div>
        <p className="mt-4 truncate text-sm text-muted">
          {p.vehicle} · {p.customer} · {p.number}
        </p>
        <h1 className="mt-1 text-2xl leading-tight font-extrabold sm:text-3xl">{current.title}</h1>
        <p className="mt-1 text-base text-muted">{current.help}</p>
      </div>

      <div className="mt-5">
        {pre.validation && (
          <div {...show('validation')} className={panel}>
            {/* 1. Validation */}
            <Check done={r.validated} title={r.validated ? 'Réservation validée' : 'Réservation à valider'}>
              {!r.validated && (
                <>
                  <button type="button" disabled={!!quickBusy} onClick={() => quick('valider', setStatusAction, { to: 'confirmee' })} className="btn btn-primary btn-lg mt-2 w-full">
                    {quickBusy === 'valider' ? 'Validation…' : 'Valider la réservation'}
                  </button>
                </>
              )}
            </Check>

            {refreshing && <p className="text-center text-sm font-semibold text-muted">Mise à jour…</p>}
            {quickMsg && (
              <p role={quickMsg.ok ? 'status' : 'alert'} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${quickMsg.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
                {quickMsg.text}
              </p>
            )}
          </div>
        )}

        {pre.encaissement && (
          <div {...show('encaissement')} className={panel}>
            {/* 2. Paiement */}
            <Check done={r.dueCents === 0} title={r.dueCents === 0 ? 'Location réglée' : `Reste à encaisser : ${euro(r.dueCents)}`}>
              {r.dueCents > 0 && (
                <div className="mt-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['tpe', 'Carte (TPE)'],
                        ['especes', 'Espèces'],
                        ['cheque', 'Chèque'],
                        ['virement', 'Virement'],
                      ] as const
                    ).map(([v, label]) => (
                      <button key={v} type="button" onClick={() => setPayMeans(v)} aria-pressed={payMeans === v} className={`min-h-12 rounded-xl border-2 px-3 text-sm font-bold ${payMeans === v ? 'border-ink bg-lime/25' : 'border-line bg-white'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <input value={payRef} onChange={(e) => setPayRef(e.target.value.slice(0, 40))} placeholder={payMeans === 'tpe' ? 'N° du ticket TPE' : 'Remarque (facultatif)'} aria-label={payMeans === 'tpe' ? 'Numéro du ticket TPE' : 'Remarque'} autoComplete="off" className="input h-12 text-base" />
                  {payMeans === 'tpe' && <input value={payLast4} onChange={(e) => setPayLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="4 derniers chiffres de la carte (facultatif)" aria-label="4 derniers chiffres de la carte" autoComplete="off" className="input h-12 text-base" />}
                  <button
                    type="button"
                    disabled={!!quickBusy || (payMeans === 'tpe' && payRef.trim().length < 3)}
                    onClick={() => {
                      const amount = (r.dueCents / 100).toFixed(2).replace('.', ',');
                      if (payMeans === 'tpe') quick('payer', tpePaymentAction, { amount, tpeRef: payRef.trim(), last4: payLast4 });
                      else quick('payer', manualPaymentAction, { amount, means: payMeans, note: payRef.trim() });
                    }}
                    className="btn btn-dark btn-lg w-full"
                  >
                    {quickBusy === 'payer' ? 'Enregistrement…' : `Encaisser ${euro(r.dueCents)}`}
                  </button>
                </div>
              )}
            </Check>

            {refreshing && <p className="text-center text-sm font-semibold text-muted">Mise à jour…</p>}
            {quickMsg && (
              <p role={quickMsg.ok ? 'status' : 'alert'} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${quickMsg.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
                {quickMsg.text}
              </p>
            )}
          </div>
        )}

        {pre.caution && (
          <div {...show('caution')} className={panel}>
            {/* 3. Caution */}
            <Check
              done={r.deposit === 'ok' || r.deposit === 'none'}
              title={
                r.deposit === 'ok'
                  ? `Caution en règle${r.depositCents ? ` (${euro(r.depositCents)})` : ''}`
                  : r.deposit === 'none'
                    ? 'Pas de caution pour cette location'
                    : r.deposit === 'requested'
                      ? 'Caution demandée en ligne, pas encore déposée'
                      : r.deposit === 'expired'
                        ? 'Empreinte de caution expirée'
                        : 'Caution à prendre'
              }
            >
              {(r.deposit === 'missing' || r.deposit === 'requested' || r.deposit === 'expired') && (
                <div className="mt-2 space-y-2">
                  {r.deposit === 'requested' && <p className="text-sm text-muted">Le client peut la déposer depuis son lien de suivi. Vous pouvez aussi la prendre au terminal maintenant :</p>}
                  <div className="flex items-center gap-2 rounded-xl border-2 border-line bg-white px-3 focus-within:border-ink">
                    <input value={depAmount} onChange={(e) => setDepAmount(e.target.value.replace(/[^\d,.]/g, '').slice(0, 8))} inputMode="decimal" placeholder="Montant de la caution" aria-label="Montant de la caution en euros" autoComplete="off" className="h-12 w-full min-w-0 bg-transparent text-base font-bold focus:outline-none" />
                    <span className="font-bold text-muted">€</span>
                  </div>
                  <input value={depRef} onChange={(e) => setDepRef(e.target.value.slice(0, 40))} placeholder="N° du ticket TPE (pré-autorisation)" aria-label="Numéro du ticket TPE de la caution" autoComplete="off" className="input h-12 text-base" />
                  <input value={depLast4} onChange={(e) => setDepLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="4 derniers chiffres de la carte (facultatif)" aria-label="4 derniers chiffres de la carte de caution" autoComplete="off" className="input h-12 text-base" />
                  <button type="button" disabled={!!quickBusy || !depAmount || depRef.trim().length < 3} onClick={() => quick('caution', tpeDepositAction, { amount: depAmount, tpeRef: depRef.trim(), last4: depLast4 })} className="btn btn-dark btn-lg w-full">
                    {quickBusy === 'caution' ? 'Enregistrement…' : 'Enregistrer la caution prise au TPE'}
                  </button>
                  <button
                    type="button"
                    disabled={!!quickBusy}
                    onClick={() => {
                      if (window.confirm('Confirmer : aucune caution pour cette location ?')) quick('sans', waiveDepositAction, {});
                    }}
                    className="btn btn-outline w-full"
                  >
                    {quickBusy === 'sans' ? 'Enregistrement…' : 'Pas de caution pour cette location'}
                  </button>
                </div>
              )}
            </Check>

            {refreshing && <p className="text-center text-sm font-semibold text-muted">Mise à jour…</p>}
            {quickMsg && (
              <p role={quickMsg.ok ? 'status' : 'alert'} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${quickMsg.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
                {quickMsg.text}
              </p>
            )}
          </div>
        )}

        {pre.vehicule && (
          <div {...show('vehicule')} className={panel}>
            {/* 4. Véhicule */}
            <Check done={!r.stillOut} title={r.stillOut ? 'Le véhicule n’est pas encore rentré' : 'Véhicule à l’agence'}>
              {r.stillOut && (
                <>
                  <p className="text-sm text-muted">
                    La location {r.stillOut.number} ({r.stillOut.customer}) est toujours en cours. Enregistrez d’abord son retour.
                  </p>
                  <Link href={`/admin/reservations/${r.stillOut.id}/retour`} className="btn btn-dark btn-lg mt-2 w-full">
                    Faire le retour de {r.stillOut.number}
                  </Link>
                </>
              )}
            </Check>

            {refreshing && <p className="text-center text-sm font-semibold text-muted">Mise à jour…</p>}
            {quickMsg && (
              <p role={quickMsg.ok ? 'status' : 'alert'} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${quickMsg.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
                {quickMsg.text}
              </p>
            )}
          </div>
        )}

        {dep && (
          <div {...show('client')} className={panel}>
            <p className="rounded-2xl bg-white px-4 py-3 text-base ring-1 ring-line">
              <strong>{p.customer}</strong>
              <span className="block text-sm text-muted">{p.phone}</span>
            </p>
            {(
              [
                ['permis', 'Permis de conduire', 'Original, en cours de validité, bonne catégorie', license, setLicense, 'licenseChecked'],
                ['identite', 'Pièce d’identité', 'Carte d’identité ou passeport, au nom du client', idDoc, setIdDoc, 'idChecked'],
              ] as const
            ).map(([k2, label, hint, checked, setChecked, field]) => {
              const n = docCount(k2);
              return (
                <div key={k2} className={`rounded-2xl border-2 p-4 ${n > 0 && checked ? 'border-ink bg-lime/20' : 'border-line bg-white'}`}>
                  <p className="flex items-center gap-3 text-base font-bold">
                    <Tick on={n > 0 && checked} /> {label}
                  </p>
                  {docShots[k2].length > 0 && (
                    <ul className="mt-3 grid grid-cols-2 gap-2">
                      {docShots[k2].map((url, i) => (
                        <li key={url} className="relative aspect-[3/2] overflow-hidden rounded-xl bg-line">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt={`${label}, ${i === 0 ? 'recto' : 'verso'}`} className="size-full object-cover" />
                          <span className="absolute bottom-1 left-1 rounded bg-ink/80 px-1.5 py-0.5 text-[11px] font-bold text-white">{i === 0 && !docAtOpen[k2] ? 'Recto' : 'Verso'}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {docAtOpen[k2] > 0 && docShots[k2].length === 0 && <p className="mt-2 text-sm text-muted">Déjà dans le dossier ({docAtOpen[k2]} photo{docAtOpen[k2] > 1 ? 's' : ''}).</p>}
                  {n < 2 && (
                    <label className={`btn mt-3 w-full cursor-pointer ${n === 0 ? 'btn-primary btn-lg' : 'btn-outline'}`}>
                      {docBusy === k2 ? 'Envoi de la photo…' : n === 0 ? `Prendre en photo le ${k2 === 'permis' ? 'permis' : 'document'} (recto)` : 'Ajouter le verso (facultatif)'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        data-doc={k2}
                        disabled={!!docBusy}
                        className="sr-only"
                        onChange={(e) => {
                          void shootDoc(k2, e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                  <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                    <input type="checkbox" name={field} value="on" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="size-5 accent-ink" />
                    <span>
                      <strong>Original vérifié</strong>
                      <span className="block text-muted">{hint}</span>
                    </span>
                  </label>
                </div>
              );
            })}
            {docError && (
              <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
                {docError}
              </p>
            )}
            <p className="text-xs text-muted">Les photos sont rangées dans les pièces du dossier, en accès réservé à l’agence. Ne photographiez jamais la carte bancaire.</p>
          </div>
        )}

        {dep && (
          <div {...show('infos')} className={panel}>
            {(
              [
                ['licenseNumber', 'N° de permis *'],
                ['licenseDate', 'Permis délivré le *'],
                ['licensePlace', 'Permis délivré à'],
                ['idNumber', 'N° de pièce d’identité *'],
                ['birthDate', 'Date de naissance *'],
                ['birthPlace', 'Lieu de naissance'],
                ['address', 'Adresse complète *'],
              ] as const
            ).map(([k2, label]) => {
              const big = 'input mt-1 h-14 text-base';
              const err = infoErrors[k2];
              return (
                <div key={k2}>
                  <label htmlFor={`hw-${k2}`} className="block text-sm font-bold tracking-wide text-muted uppercase">
                    {label}
                  </label>
                  {k2 === 'licenseNumber' || k2 === 'idNumber' ? (
                    <DocField kind={k2 === 'licenseNumber' ? 'license' : 'id'} id={`hw-${k2}`} value={info[k2]} onValueChange={(v) => setI(k2, v)} className={big} />
                  ) : k2 === 'address' || k2 === 'licensePlace' || k2 === 'birthPlace' ? (
                    <div className="mt-1">
                      <PlaceField kind={k2 === 'address' ? 'address' : 'city'} id={`hw-${k2}`} value={info[k2]} onValueChange={(v) => setI(k2, v)} className="input h-14 text-base" />
                    </div>
                  ) : (
                    <input
                      id={`hw-${k2}`}
                      type="date"
                      value={info[k2]}
                      onChange={(e) => setI(k2, e.target.value)}
                      min={k2 === 'birthDate' ? BIRTH_DATE_MIN : LICENSE_DATE_MIN}
                      max={k2 === 'birthDate' ? birthDateMax() : licenseDateMax()}
                      className={big}
                    />
                  )}
                  {err && <p className="mt-1 text-sm font-semibold text-red-700">{err}</p>}
                </div>
              );
            })}
            <p className="text-xs text-muted">* obligatoire. Ces informations sont reprises sur le contrat de location.</p>
          </div>
        )}

        {!dep && (
          <div {...show('heure')} className={panel}>
            {p.late ? (
              <div className="rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-4 text-red-900">
                <p className="flex items-center gap-3 text-xl font-extrabold">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-base text-white" aria-hidden="true">
                    !
                  </span>
                  En retard de {p.late.label}
                </p>
                <p className="mt-2 text-base">
                  {p.late.days > 0
                    ? `${p.late.days} jour${p.late.days > 1 ? 's' : ''} de retard, soit ${euro(p.late.feeCents)} au tarif du contrat. Le montant est proposé au décompte : vous pourrez le retirer pour un geste commercial.`
                    : p.late.inGrace
                      ? 'Dans la marge d’une heure : rien n’est facturé.'
                      : 'La journée entamée est déjà payée : rien de plus à facturer.'}
                </p>
                <p className="mt-2 text-sm">Le retard sera noté dans le dossier et sur l’état des lieux.</p>
              </div>
            ) : (
              <p className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-lime/25 px-4 py-4 text-xl font-extrabold">
                <Tick on /> Rendu à l’heure
              </p>
            )}
          </div>
        )}

        <div {...show('km')} className={panel}>
          <label htmlFor="hw-km" className="sr-only">
            Kilométrage au compteur
          </label>
          <div className="flex items-center gap-3 rounded-2xl border-2 border-line bg-white px-4 py-3 focus-within:border-ink">
            <input
              id="hw-km"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={km}
              onChange={(e) => setKm(e.target.value.replace(/\D/g, '').slice(0, 7))}
              placeholder="0"
              className="w-full min-w-0 bg-transparent font-display text-4xl font-extrabold tracking-tight focus:outline-none"
            />
            <span className="text-xl font-bold text-muted">km</span>
          </div>
          {driven !== null && driven >= 0 && (
            <p className="rounded-2xl bg-white px-4 py-3 text-base ring-1 ring-line">
              Distance parcourue : <strong>{driven.toLocaleString('fr-FR')} km</strong>
              {p.includedKm !== null && (
                <span className="block text-sm text-muted">
                  {p.includedKm.toLocaleString('fr-FR')} km inclus{extraKm ? ` · ${extraKm.toLocaleString('fr-FR')} km supplémentaires` : ' · aucun kilomètre supplémentaire'}
                </span>
              )}
            </p>
          )}
        </div>

        <div {...show('carburant')} className="grid gap-2">
          {FUEL_LEVELS.map((l) => (
            <button key={l} type="button" onClick={() => setFuel(l)} aria-pressed={fuel === l} className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 text-left text-lg font-bold transition ${fuel === l ? 'border-ink bg-lime/25' : 'border-line bg-white'}`}>
              <Tick on={fuel === l} /> {l}
            </button>
          ))}
        </div>

        <div {...show('etat')} className={panel}>
          {CLEANLINESS.map((l) => (
            <Toggle key={l} name={`f.${boxKey(k, l)}`} label={l} checked={clean.includes(l)} onChange={(v) => setClean((c) => (v ? [...c, l] : c.filter((x) => x !== l)))} />
          ))}
          <div className="flex items-center justify-between pt-2">
            <p className="text-sm font-bold tracking-wide text-muted uppercase">Équipements et documents</p>
            <button type="button" onClick={() => setEquip(equip.length === EQUIPMENT.length ? [] : [...EQUIPMENT])} className="text-sm font-semibold underline">
              {equip.length === EQUIPMENT.length ? 'Tout décocher' : 'Tout cocher'}
            </button>
          </div>
          {EQUIPMENT.map((l) => (
            <Toggle key={l} name={`f.${boxKey(`${k}_eq`, l)}`} label={l} checked={equip.includes(l)} onChange={(v) => setEquip((c) => (v ? [...c, l] : c.filter((x) => x !== l)))} />
          ))}
        </div>

        {ZONES.map((z) => {
          const zs = zones[z.id];
          const mine = zonePhotos(z.id);
          return (
            <div key={z.id} {...show(z.id)} className={panel}>
              <div className="rounded-2xl bg-white px-4 py-4 ring-1 ring-line">
                <ZoneSketch zone={z.id} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setZone(z.id, { s: 'ok' })} aria-pressed={zs.s === 'ok'} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 text-center text-base leading-tight font-bold transition ${zs.s === 'ok' ? 'border-ink bg-lime/25' : 'border-line bg-white'}`}>
                  <Tick on={zs.s === 'ok'} />
                  {dep ? 'Rien à signaler' : 'Rien de nouveau'}
                </button>
                <button type="button" onClick={() => setZone(z.id, { s: 'ko' })} aria-pressed={zs.s === 'ko'} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 text-center text-base leading-tight font-bold transition ${zs.s === 'ko' ? 'border-amber-500 bg-amber-50' : 'border-line bg-white'}`}>
                  <span className={`flex size-7 items-center justify-center rounded-full border-2 text-sm font-bold ${zs.s === 'ko' ? 'border-amber-600 bg-amber-500 text-white' : 'border-line text-transparent'}`} aria-hidden="true">
                    !
                  </span>
                  {dep ? 'Il y a un défaut' : 'Nouveau dommage'}
                </button>
              </div>
              {zs.s === 'ko' && (
                <>
                  <label htmlFor={`hw-note-${z.id}`} className="block pt-1 text-sm font-bold tracking-wide text-muted uppercase">
                    Quel défaut ?
                  </label>
                  <textarea id={`hw-note-${z.id}`} value={zs.note} onChange={(e) => setZone(z.id, { note: e.target.value })} rows={3} maxLength={180} placeholder="Ex. rayure, bosse, éclat, élément cassé…" className="input min-h-24 text-base" />
                  {mine.length > 0 && (
                    <ul className="grid grid-cols-3 gap-2">
                      {mine.map((ph, i) => (
                        <li key={ph.url} className="relative aspect-square overflow-hidden rounded-xl bg-line">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={ph.url} alt={`Photo ${z.label.toLowerCase()} ${i + 1}`} className="size-full object-cover" />
                          <button
                            type="button"
                            onClick={() => {
                              URL.revokeObjectURL(ph.url);
                              setPhotos((list) => list.filter((x) => x !== ph));
                            }}
                            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-ink/85 text-base font-bold text-white"
                            aria-label={`Retirer la photo ${i + 1}`}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {photoError && (
                    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-900">
                      {photoError}
                    </p>
                  )}
                  {mine.length < 2 && photos.length < 10 && (
                    <label className="btn btn-outline btn-lg w-full cursor-pointer">
                      {photoBusy ? 'Préparation de la photo…' : mine.length ? 'Prendre une autre photo' : 'Prendre une photo'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        data-zone={z.id}
                        className="sr-only"
                        onChange={(e) => {
                          void addPhotos(e.target.files, z.id);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </>
              )}
            </div>
          );
        })}

        {!dep && (
          <div {...show('decompte')} className={panel}>
            <dl className="divide-y divide-line rounded-2xl bg-white px-4 ring-1 ring-line">
              <div className="flex justify-between gap-3 py-3 text-base">
                <dt>Distance parcourue</dt>
                <dd className="font-bold">{driven === null ? '—' : `${driven.toLocaleString('fr-FR')} km`}</dd>
              </div>
              <div className="flex justify-between gap-3 py-3 text-base">
                <dt>
                  Kilomètres supplémentaires
                  {p.includedKm === null && <span className="block text-sm text-muted">Pas de kilométrage inclus sur cette location</span>}
                </dt>
                <dd className="text-right font-bold">
                  {extraKm ? `${extraKm.toLocaleString('fr-FR')} km` : 'aucun'}
                  {extraKm && p.extraKmCents !== null ? <span className="block text-sm font-semibold text-muted">{euro(extraKmFee)}</span> : null}
                </dd>
              </div>
              {p.lateDays > 0 && (
                <div className="flex justify-between gap-3 py-3 text-base">
                  <dt>
                    Retard à la restitution
                    <span className="block text-sm text-muted">
                      {p.lateDays} jour{p.lateDays > 1 ? 's' : ''} entamé{p.lateDays > 1 ? 's' : ''} au-delà de la durée prévue
                    </span>
                  </dt>
                  <dd className="text-right font-bold">{chargeLate ? euro(lateFee || (p.late?.feeCents ?? 0)) : 'non facturé'}</dd>
                </div>
              )}
            </dl>
            {p.lateDays > 0 && <Toggle name="hw-late" label={`Facturer le retard (${euro(p.late?.feeCents ?? p.lateDays * p.pricePerDayCents)})`} hint="Décochez pour un geste commercial" checked={chargeLate} onChange={setChargeLate} />}
            {(
              [
                ['hw-fuelfee', 'f.dc_carburant', 'Carburant manquant (€)', p.departureFuel && fuel && p.departureFuel !== fuel ? `Départ : ${p.departureFuel} · retour : ${fuel}` : 'Laissez vide si le niveau est le même qu’au départ', fuelFee, setFuelFee],
                ['hw-otherfee', 'f.dc_autres', 'Autres frais (€)', 'Nettoyage, équipement manquant, franchise…', otherFee, setOtherFee],
              ] as const
            ).map(([id, name, label, hint, value, set]) => (
              <div key={id}>
                <label htmlFor={id} className="block text-sm font-bold tracking-wide text-muted uppercase">
                  {label}
                </label>
                <input id={id} name={name} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => set(e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))} placeholder="0" className="input mt-1 h-14 text-xl font-bold" />
                <p className="mt-1 text-sm text-muted">{hint}</p>
              </div>
            ))}
            {cents(otherFee) > 0 && (
              <div>
                <label htmlFor="hw-otherwhy" className="block text-sm font-bold tracking-wide text-muted uppercase">
                  Motif des autres frais
                </label>
                <input id="hw-otherwhy" name="f.dc_autres_motif" value={otherWhy} onChange={(e) => setOtherWhy(e.target.value.slice(0, 80))} autoComplete="off" placeholder="Ex. nettoyage, sangle manquante" className="input mt-1 h-12 text-base" />
              </div>
            )}
            <p className={`flex items-baseline justify-between gap-3 rounded-2xl px-4 py-4 ${totalDue ? 'bg-amber-50 text-amber-950' : 'bg-lime/25'}`}>
              <span className="text-base font-bold">Total dû par le client</span>
              <span className="font-display text-3xl font-extrabold">{euro(totalDue)}</span>
            </p>
            {totalDue > 0 && <p className="text-sm text-muted">En validant le retour, ces frais s’ajoutent au reste dû de la réservation. Vous les encaissez ensuite sur la fiche (carte, espèces ou retenue sur la caution) ; le client peut aussi les régler depuis son lien de suivi.</p>}
          </div>
        )}

        <div {...show('signatures')} className={panel}>
          <SignaturePad key={`c${sigKey}`} name={`f.sig_${k}_locataire`} label={`Le client — ${p.customer}`} hint="Signez avec le doigt dans le cadre" initial={sigClient} onChange={setSigClient} className="bg-white" />
          <SignaturePad key={`a${sigKey}`} name={`f.sig_${k}_loueur`} label="L’agence" hint="Signez avec le doigt dans le cadre" initial={sigAgency} onChange={setSigAgency} className="bg-white" />
          <p className="text-xs text-muted">
            {dep
              ? 'En signant, le client reconnaît avoir reçu le véhicule dans l’état décrit et accepte les conditions générales de location.'
              : 'En signant, le client reconnaît l’état du véhicule constaté au retour et le décompte ci-dessus.'}
          </p>
        </div>

        <div {...show('recap')} className={panel}>
          <dl className="divide-y divide-line rounded-2xl bg-white px-4 ring-1 ring-line">
            {dep && (pre.validation || pre.encaissement || pre.caution || pre.vehicule) && recapRow('Validation, paiement, caution', readyOk ? 'En règle' : 'À régler', pre.validation ? 'validation' : pre.encaissement ? 'encaissement' : pre.caution ? 'caution' : 'vehicule')}
            {dep && recapRow('Client', `Permis ${info.licenseNumber || '—'} · pièce ${info.idNumber || '—'}`, 'infos')}
            {dep && recapRow('Papiers du client', license && idDoc ? 'Vérifiés' : 'À vérifier', 'client')}
            {!dep && recapRow('Ponctualité', p.late ? `En retard de ${p.late.label}` : 'À l’heure', 'heure')}
            {recapRow('Kilométrage', kmNum === null ? '—' : `${kmNum.toLocaleString('fr-FR')} km`, 'km')}
            {recapRow('Carburant', fuel || '—', 'carburant')}
            {recapRow('Propreté', clean.length === CLEANLINESS.length ? 'Intérieur et extérieur propres' : clean.length ? clean.join(', ') : 'Rien de coché', 'etat')}
            {recapRow('Équipements', `${equip.length} sur ${EQUIPMENT.length}`, 'etat')}
            {recapRow(dep ? 'Tour du véhicule' : 'Nouveaux dommages', defects.length ? `${defects.map((z) => z.label).join(', ')}${photos.length ? ` · ${photos.length} photo${photos.length > 1 ? 's' : ''}` : ''}` : 'Rien à signaler', defects[0]?.id ?? 'avant')}
            {!dep && recapRow('Total dû par le client', euro(totalDue), 'decompte')}
            {recapRow('Signatures', sigClient && sigAgency ? 'Client et agence' : 'Incomplètes', 'signatures')}
          </dl>
          {firstBad !== -1 && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
              Il manque encore : {steps.filter((s) => !s.ok).map((s) => s.title.toLowerCase()).join(', ')}.
            </p>
          )}
          {state.message && !state.ok && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
              {state.message}
            </p>
          )}
        </div>
      </div>

      {/* Barre d'action fixe : toujours sous le pouce. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur print:hidden lg:left-[16rem]">
        <div className="mx-auto max-w-lg">
          {!current.ok && current.why && !last && <p className="mb-2 text-center text-sm font-semibold text-muted">{current.why}</p>}
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="btn btn-outline btn-lg shrink-0">
                Retour
              </button>
            )}
            {last ? (
              <button key="valider" type="submit" disabled={firstBad !== -1 || pending} className="btn btn-primary btn-lg min-w-0 flex-1 whitespace-normal">
                {pending ? 'Enregistrement…' : dep ? 'Valider le départ' : 'Valider le retour'}
              </button>
            ) : (
              <button key="continuer" type="button" onClick={() => setStep(step + 1)} disabled={!current.ok} className="btn btn-primary btn-lg min-w-0 flex-1">
                Valider et continuer
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
