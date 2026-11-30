import type { Metadata } from 'next';
import { OrConfirm } from '@/components/Badge';
import { LegalPage } from '@/components/LegalPage';
import { getStore } from '@/lib/db';

export const metadata: Metadata = { title: 'Mentions légales' };

export default async function LegalNoticePage() {
  const a = (await getStore().read()).settings.agency;
  return (
    <LegalPage title="Mentions légales">
      <h2>Éditeur du site</h2>
      <ul>
        <li>Nom commercial : {a.name}</li>
        <li>Raison sociale : <OrConfirm value={a.legalName} /></li>
        <li>Adresse : {a.address}, {a.zip} {a.city}</li>
        <li>SIRET : <OrConfirm value={a.siret} /></li>
        <li>Téléphone : <OrConfirm value={a.phone} /></li>
        <li>E-mail : <OrConfirm value={a.email} /></li>
        <li>Directeur de la publication : <OrConfirm value={null} /></li>
      </ul>
      <h2>Hébergement</h2>
      <p>Hébergeur : <OrConfirm value={null} />.</p>
      <h2>Crédits photographiques</h2>
      <p>Les photos de véhicules proviennent de Wikimedia Commons et sont utilisées sous licence libre. L’auteur et la licence de chaque photo sont indiqués sur la fiche du véhicule concerné. Elles illustrent un type de véhicule et ne sont pas contractuelles.</p>
      <h2>Paiement</h2>
      <p>Les paiements en ligne sont traités par Stripe. Aucune donnée de carte bancaire ne transite par ce site ni n’y est conservée.</p>
    </LegalPage>
  );
}
