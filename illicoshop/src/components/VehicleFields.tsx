import { Field } from './admin';
import { CATEGORY_LABEL, eurosInput } from '@/lib/format';
import type { Vehicle } from '@/lib/types';

/** Champs communs à la création et à la modification. Un champ laissé vide reste « à confirmer ». */
export function VehicleFields({ v }: { v?: Vehicle }) {
  return (
    <>
      <Field label="Nom" name="name" defaultValue={v?.name} required className="sm:col-span-2" />
      <div>
        <label className="label" htmlFor="category">
          Catégorie
        </label>
        <select id="category" name="category" defaultValue={v?.category ?? 'fourgon'} className="input">
          {Object.entries(CATEGORY_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <Field label="Prix par jour (€)" name="price" defaultValue={eurosInput(v?.pricePerDayCents ?? null)} inputMode="decimal" />
      <Field label="Caution (€)" name="deposit" defaultValue={eurosInput(v?.depositCents ?? null)} inputMode="decimal" hint="Vide = inconnue (« à confirmer »). Ne mettez 0 que s’il n’y a réellement pas de caution." />
      <Field label="Km inclus par jour" name="includedKm" defaultValue={v?.includedKmPerDay ?? ''} inputMode="numeric" />
      <Field label="Km supplémentaire (€)" name="extraKm" defaultValue={eurosInput(v?.extraKmCents ?? null)} inputMode="decimal" />
      <Field label="Places" name="seats" defaultValue={v?.seats ?? ''} inputMode="numeric" />
      <Field label="Carburant" name="fuel" defaultValue={v?.fuel ?? ''} />
      <Field label="Permis requis" name="license" defaultValue={v?.license ?? ''} placeholder="ex. B" />
      <Field label="Volume utile (m³)" name="volumeM3" defaultValue={v?.volumeM3 ?? ''} inputMode="decimal" />
      <Field label="Charge utile (kg)" name="payloadKg" defaultValue={v?.payloadKg ?? ''} inputMode="numeric" />
      <div>
        <label className="label" htmlFor="tailLift">
          Hayon élévateur
        </label>
        <select id="tailLift" name="tailLift" defaultValue={v?.tailLift === null || v?.tailLift === undefined ? '' : v.tailLift ? 'oui' : 'non'} className="input">
          <option value="">À confirmer</option>
          <option value="oui">Oui</option>
          <option value="non">Non</option>
        </select>
      </div>
      <Field label="Immatriculation" name="plate" defaultValue={v?.plate ?? ''} placeholder="ex. AB-123-CD" hint="Usage interne (contrat). Jamais affichée sur le site." />
      <Field label="Précision affichée au client" name="note" defaultValue={v?.note ?? ''} className="sm:col-span-2" placeholder="ex. Modèle exact à confirmer" />
      <div className="sm:col-span-3">
        <label className="label" htmlFor="description">
          Description
        </label>
        <textarea id="description" name="description" rows={3} defaultValue={v?.description ?? ''} className="input" />
      </div>
      <label className="flex items-start gap-2.5 text-sm sm:col-span-3">
        <input type="checkbox" name="confirmed" defaultChecked={v?.confirmed} className="mt-0.5 size-4 accent-ink" />
        <span>
          <strong>Véhicule confirmé par l’agence</strong> : il fait réellement partie du parc. Sans cette confirmation, il reste un brouillon non publiable.
        </span>
      </label>
    </>
  );
}
