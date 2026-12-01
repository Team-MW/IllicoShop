import Link from 'next/link';
import { BookingCta, ContentHero, HeroActions, PageFaq, Prose, RelatedLinks, VehicleGrid } from '@/components/ContentPage';
import { pageMeta } from '@/lib/seo';

const PATH = '/location-utilitaire-demenagement-toulouse';

export const metadata = pageMeta({
  title: 'Location utilitaire déménagement à Toulouse',
  description: 'Déménagez vous-même à Toulouse avec un utilitaire de location : quel volume choisir, comment charger, combien de temps prévoir. Réservation en ligne.',
  path: PATH,
  image: '/vehicles/fiat-ducato-1.jpg',
});

export default function Page() {
  return (
    <>
      <ContentHero
        crumbs={[{ label: 'Utilitaires', href: '/catalogue' }, { label: 'Déménagement' }]}
        eyebrow="Déménagement"
        title="Louer un utilitaire pour son déménagement à Toulouse"
        intro="Déménager soi-même, c’est avant tout choisir le bon véhicule et bien s’organiser. Voici comment réussir votre déménagement avec un utilitaire loué à Toulouse."
      >
        <HeroActions />
      </ContentHero>

      <Prose>
        <h2>Quel véhicule pour quel logement ?</h2>
        <p>Les volumes ci-dessous sont des ordres de grandeur : tout dépend de la quantité de meubles et de cartons. En cas de doute, prenez la taille au-dessus ou prévoyez un second trajet.</p>
        <table>
          <thead>
            <tr>
              <th>Logement</th>
              <th>Volume à prévoir</th>
              <th>Véhicule conseillé</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Chambre, studio</td>
              <td>environ 6 à 10 m³</td>
              <td>
                <Link href="/location-fourgon-toulouse">Fourgon</Link>
              </td>
            </tr>
            <tr>
              <td>Deux-pièces</td>
              <td>environ 10 à 15 m³</td>
              <td>Grand fourgon</td>
            </tr>
            <tr>
              <td>Trois-pièces</td>
              <td>environ 15 à 25 m³</td>
              <td>
                <Link href="/location-camion-hayon-toulouse">Camion caisse avec hayon</Link>
              </td>
            </tr>
            <tr>
              <td>Maison, grand logement</td>
              <td>30 m³ et plus</td>
              <td>Plusieurs trajets, ou <Link href="/location-camion-toulouse">camion porteur</Link> (permis C1 ou C)</td>
            </tr>
          </tbody>
        </table>

        <h2>Les bons réflexes avant le jour J</h2>
        <ul>
          <li><strong>Réservez tôt</strong>, surtout pour un week-end ou une fin de mois, périodes les plus demandées.</li>
          <li>Estimez la <strong>durée réelle</strong> : chargement, trajet, déchargement et retour du véhicule. Chaque tranche de 24 heures commencée est facturée.</li>
          <li>Préparez tous vos cartons avant de récupérer le véhicule, pour ne pas perdre de temps de location.</li>
          <li>Vérifiez les <strong>accès</strong> aux deux adresses : hauteur des porches, largeur des rues, stationnement. Dans le centre de Toulouse comme dans beaucoup de centres-villes, renseignez-vous auprès de la mairie si vous devez réserver un emplacement de stationnement.</li>
          <li>Prévoyez de quoi arrimer et protéger : sangles, couvertures, diable. Les options proposées par l’agence s’ajoutent lors de la réservation.</li>
        </ul>

        <h2>Bien charger le véhicule</h2>
        <ol>
          <li>Placez les objets <strong>les plus lourds au fond et au sol</strong>, contre la cloison de la cabine : électroménager, meubles massifs.</li>
          <li>Montez ensuite les meubles, debout et calés, puis comblez les vides avec les cartons.</li>
          <li>Répartissez le poids de façon équilibrée entre la gauche et la droite.</li>
          <li><strong>Sanglez</strong> le chargement : une charge qui glisse abîme vos affaires et rend le véhicule dangereux.</li>
          <li>Respectez la charge utile indiquée sur la carte grise : un véhicule en surcharge freine moins bien et vous expose à une amende.</li>
        </ol>

        <h2>Conduire un utilitaire chargé</h2>
        <p>
          Un utilitaire est plus haut, plus long et plus lourd qu’une voiture. Augmentez vos distances de sécurité, anticipez les freinages, prenez les virages plus larges et méfiez-vous du vent latéral. Avant de partir, repérez la hauteur du
          véhicule pour éviter les parkings couverts et les passages limités. Consultez aussi <Link href="/guide/preparer-sa-location">Bien préparer sa location</Link>.
        </p>
      </Prose>

      <VehicleGrid categories={['fourgon', 'caisse_hayon']} title="Les utilitaires pour déménager" />

      <PageFaq
        items={[
          ['Quel utilitaire louer pour déménager un studio ?', 'Un fourgon suffit le plus souvent : comptez environ 6 à 10 m³ pour un studio. Le volume exact dépend de votre mobilier.'],
          ['Faut-il un hayon pour déménager ?', 'Il n’est pas obligatoire, mais il change tout dès que vous avez de l’électroménager ou des meubles lourds : la plateforme les monte à hauteur du plancher, sans effort.'],
          ['Combien de temps louer le véhicule ?', 'Comptez le chargement, le trajet aller, le déchargement et le retour à l’agence. Pour un déménagement local, une journée suffit souvent ; pour un trajet plus long, prévoyez deux jours.'],
          ['Peut-on déménager avec un permis B ?', 'Oui. Les fourgons et les camions caisse dont le poids total autorisé en charge ne dépasse pas 3,5 tonnes se conduisent avec le permis B.'],
        ]}
      />
      <BookingCta title="Votre date est fixée ?" text="Indiquez vos dates de déménagement : vous voyez tout de suite les utilitaires disponibles et leur prix total." />
      <RelatedLinks current={PATH} />
    </>
  );
}
