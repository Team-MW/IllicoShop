import Link from 'next/link';
import { GuidePage } from '@/components/GuidePage';
import { pageMeta } from '@/lib/seo';

const PATH = '/guide/preparer-sa-location';
const TITLE = 'Bien préparer sa location d’utilitaire';
const INTRO = 'Du choix des dates au retour des clés : la marche à suivre pour une location sans stress et sans mauvaise surprise.';

export const metadata = pageMeta({ title: 'Bien préparer sa location d’utilitaire : la liste à suivre', description: 'Documents à apporter, état des lieux, chargement, conduite, carburant, retour : tous nos conseils pour préparer la location d’un fourgon ou d’un camion.', path: PATH });

export default function Page() {
  return (
    <GuidePage path={PATH} title={TITLE} intro={INTRO}>
      <h2>Avant de réserver</h2>
      <ul>
        <li>Estimez le volume à transporter avec notre guide <Link href="/guide/quel-utilitaire-choisir">Quel utilitaire choisir ?</Link></li>
        <li>Vérifiez que votre permis correspond au véhicule : voir <Link href="/guide/permis-utilitaire">Quel permis pour conduire un utilitaire ?</Link></li>
        <li>Calculez large pour la durée : chaque tranche de 24 heures commencée est facturée, et un retard peut gêner le client suivant.</li>
        <li>Réservez à l’avance pour les week-ends et les fins de mois.</li>
      </ul>

      <h2>Les documents à apporter</h2>
      <ul>
        <li>Votre <strong>permis de conduire original</strong>, en cours de validité.</li>
        <li>Une <strong>pièce d’identité</strong> : carte nationale d’identité ou passeport.</li>
        <li>La <strong>carte bancaire</strong> du conducteur, pour l’empreinte de caution. Voir <Link href="/guide/caution-location-utilitaire">comment fonctionne la caution</Link>.</li>
      </ul>
      <p>Ne nous envoyez jamais de photo de votre carte bancaire : elle n’est demandée à aucun moment.</p>

      <h2>Au départ : l’état des lieux</h2>
      <p>
        Avant de partir, faites le tour du véhicule avec l’agence et signalez tout ce que vous voyez : rayures, bosses, impacts sur le pare-brise, état des pneus, propreté de l’intérieur. Le kilométrage et le niveau de carburant sont notés. Ce
        constat vous protège : ce qui est relevé au départ ne pourra pas vous être imputé au retour.
      </p>

      <h2>Sur la route</h2>
      <ul>
        <li>Réglez le siège et les rétroviseurs : un utilitaire n’a souvent pas de rétroviseur central.</li>
        <li>Notez la <strong>hauteur du véhicule</strong> et repérez les passages limités : parkings, ponts, drive, stations-service.</li>
        <li>Allongez vos distances de freinage et prenez vos virages plus larges.</li>
        <li>Faites-vous guider pour les manœuvres en marche arrière.</li>
        <li>Vérifiez le type de carburant avant de faire le plein.</li>
      </ul>

      <h2>Au retour</h2>
      <ul>
        <li>Rendez le véhicule <strong>à l’heure</strong> et avec le <strong>niveau de carburant du départ</strong>.</li>
        <li>Videz-le entièrement et retirez vos déchets.</li>
        <li>Faites le constat de retour avec l’agence : kilométrage, carburant, état.</li>
        <li>Si tout est conforme, l’empreinte de caution est libérée.</li>
      </ul>

      <h2>En cas d’imprévu</h2>
      <p>
        Panne, accident, retard : prévenez l’agence sans attendre. En cas d’accident, remplissez un constat amiable ; en cas de vol, déposez plainte. Les coordonnées de l’agence sont sur la page <Link href="/agence">L’agence</Link>.
      </p>
    </GuidePage>
  );
}
