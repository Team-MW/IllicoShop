import type { Metadata } from 'next';
import { Badge } from '@/components/Badge';
import { Field, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { optionAction, settingsAction } from '../../actions';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { eurosInput } from '@/lib/format';
import type { RentalOption } from '@/lib/types';

export const metadata: Metadata = { title: 'Paramètres' };

function OptionForm({ o }: { o?: RentalOption }) {
  return (
    <ActionForm action={optionAction} className="grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto_auto]" resetOnSuccess={!o}>
      {o && <input type="hidden" name="optionId" value={o.id} />}
      <Field label="Libellé" name="label" id={`label-${o?.id ?? 'new'}`} defaultValue={o?.label} required />
      <Field label="Prix (€)" name="price" id={`price-${o?.id ?? 'new'}`} defaultValue={eurosInput(o?.priceCents ?? null)} inputMode="decimal" placeholder="à définir" />
      <div>
        <label className="label" htmlFor={`mode-${o?.id ?? 'new'}`}>
          Facturation
        </label>
        <select id={`mode-${o?.id ?? 'new'}`} name="mode" defaultValue={o?.mode ?? 'forfait'} className="input">
          <option value="forfait">Forfait</option>
          <option value="jour">Par jour</option>
        </select>
      </div>
      <label className="flex items-center gap-2 pb-2.5 text-sm">
        <input type="checkbox" name="active" defaultChecked={o?.active} className="size-4 accent-ink" /> Proposée
      </label>
      <SubmitButton className="btn btn-outline btn-sm mb-1">{o ? 'Enregistrer' : 'Ajouter'}</SubmitButton>
    </ActionForm>
  );
}

export default async function SettingsPage() {
  await requireUser('responsable');
  const db = (await getStore().read());
  const s = db.settings;
  const a = s.agency;
  return (
    <>
      <PageHeader title="Paramètres et options" subtitle="Un champ laissé vide s’affiche « à confirmer » sur le site : rien n’est inventé." />
      <ActionForm action={settingsAction} className="grid gap-6">
        <Panel title="Agence">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom commercial" name="name" defaultValue={a.name} required />
            <Field label="Raison sociale" name="legalName" defaultValue={a.legalName ?? ''} placeholder="à confirmer" />
            <Field label="Adresse" name="address" defaultValue={a.address} required />
            <div className="grid grid-cols-[1fr_2fr] gap-4">
              <Field label="Code postal" name="zip" defaultValue={a.zip} required />
              <Field label="Ville" name="city" defaultValue={a.city} required />
            </div>
            <Field label="Téléphone" name="phone" defaultValue={a.phone ?? ''} placeholder="à confirmer" />
            <Field label="E-mail" name="email" type="email" defaultValue={a.email ?? ''} placeholder="à confirmer" />
            <Field label="Horaires" name="hours" defaultValue={a.hours ?? ''} placeholder="à confirmer" />
            <Field label="SIRET" name="siret" defaultValue={a.siret ?? ''} placeholder="à confirmer" />
            <Field label="Médiateur de la consommation (nom et site ou adresse)" name="mediator" defaultValue={a.mediator ?? ''} placeholder="à confirmer — affiché dans les conditions générales" />
          </div>
        </Panel>
        <Panel title="Paiement, caution et planning">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="paymentMode">
                Paiement en ligne
              </label>
              <select id="paymentMode" name="paymentMode" defaultValue={s.paymentMode} className="input">
                <option value="integral">Totalité</option>
                <option value="acompte">Acompte</option>
              </select>
            </div>
            <Field label="Acompte (%)" name="advancePercent" defaultValue={s.advancePercent} required inputMode="numeric" hint="Utilisé en mode acompte." />
            <div>
              <label className="label" htmlFor="vat">
                Base des prix
              </label>
              <select id="vat" name="vat" defaultValue={s.pricesIncludeVat === null ? '' : s.pricesIncludeVat ? 'ttc' : 'ht'} className="input">
                <option value="">À confirmer (supposés TTC)</option>
                <option value="ttc">TTC</option>
                <option value="ht">HT</option>
              </select>
            </div>
            <Field label="Empreinte : jours avant le départ" name="leadDays" defaultValue={s.depositAuthLeadDays} required inputMode="numeric" hint="Pas d’empreinte plus tôt." />
            <Field label="Validité de l’empreinte (jours)" name="validityDays" defaultValue={s.depositAuthValidityDays} required inputMode="numeric" />
            <Field label="Préparation entre deux locations (min)" name="prepMinutes" defaultValue={s.prepMinutes} required inputMode="numeric" />
          </div>
        </Panel>
        <Panel title="Contrat de location : conditions particulières">
          <p className="mb-3 text-sm text-muted">Texte imprimé sur chaque contrat : assurance et franchise, âge et ancienneté de permis exigés, annulation, retard, carburant… Tant que ce champ est vide, le contrat laisse ces points « à compléter » : rien n’est inventé.</p>
          <label className="label" htmlFor="contractTerms">
            Conditions particulières
          </label>
          <textarea id="contractTerms" name="contractTerms" rows={8} defaultValue={s.contractTerms ?? ''} className="input" placeholder="À rédiger et faire valider par l’agence et son conseil juridique." />
        </Panel>
        <div>
          <SubmitButton className="btn btn-dark">Enregistrer les paramètres</SubmitButton>
        </div>
      </ActionForm>

      <Panel title="Options louables" className="mt-6" aside={<Badge>{db.options.filter((o) => o.active).length} proposée(s) sur le site</Badge>}>
        <p className="mb-4 text-sm text-muted">Une option sans tarif ne peut pas être proposée aux clients.</p>
        <div className="space-y-4">
          {db.options.map((o) => (
            <OptionForm key={o.id} o={o} />
          ))}
          <div className="border-t border-line pt-4">
            <p className="label">Nouvelle option</p>
            <OptionForm />
          </div>
        </div>
      </Panel>
    </>
  );
}
