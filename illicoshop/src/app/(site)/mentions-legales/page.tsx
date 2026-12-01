import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { OrConfirm } from '@/components/Badge';
import { LegalPage } from '@/components/LegalPage';
import { getStore } from '@/lib/db';

// Modèle non encore validé : la page reste consultable, mais n'est pas proposée aux moteurs de recherche.
export const metadata: Metadata = pageMeta({ title: 'Mentions légales', description: 'Mentions légales du site IllicoShop, location de véhicules utilitaires à Toulouse.', path: '/mentions-legales', index: false });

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
      <p>Le site est hébergé par Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis — vercel.com.</p>
      <h2>Crédits photographiques</h2>
      <p>Les photos de véhicules proviennent de Wikimedia Commons et sont utilisées sous licence libre. L’auteur et la licence de chaque photo sont indiqués sur la fiche du véhicule concerné. Elles illustrent un type de véhicule et ne sont pas contractuelles.</p>
      <h2>Paiement</h2>
      <p>Les paiements en ligne sont traités par Stripe. Aucune donnée de carte bancaire ne transite par ce site ni n’y est conservée.</p>
    </LegalPage>
  );
}
