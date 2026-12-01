import Link from 'next/link';
import { BookingCta, ContentHero, HeroActions, PageFaq, Prose, RelatedLinks, VehicleGrid } from '@/components/ContentPage';
import { getStore } from '@/lib/db';
import { pageMeta } from '@/lib/seo';

const PATH = '/location-utilitaire-toulouse';

export const metadata = pageMeta({
  title: 'Louer un utilitaire à Toulouse ouest',
  description: 'Louer un utilitaire dans l’ouest de Toulouse : agence proche de Blagnac, Tournefeuille, Purpan et Saint-Martin-du-Touch. Fourgons et camions à réserver en ligne.',
  path: PATH,
  image: '/vehicles/mercedes-sprinter-1.jpg',
});

export default async function Page() {
  const a = (await getStore().read()).settings.agency;
  return (
    <>
      <ContentHero
        crumbs={[{ label: 'Location d’utilitaire à Toulouse' }]}
        eyebrow="Ouest toulousain"
        title="Louer un utilitaire dans l’ouest de Toulouse"
        intro="Notre agence est installée dans l’ouest de l’agglomération toulousaine. Vous y louez un fourgon ou un camion pour vos transports à Toulouse et dans toute la région."
      >
        <HeroActions />
      </ContentHero>

      <Prose>
        <h2>Une agence dans l’ouest de Toulouse</h2>
        <p>
          Le retrait et le retour des véhicules se font à l’agence, {a.address}, {a.zip} {a.city}. Située dans l’ouest de l’agglomération, elle est pratique aussi bien depuis Toulouse que depuis les communes voisines.
        </p>

        <h2>Les communes proches de l’agence</h2>
        <p>Vous habitez ou travaillez à Toulouse ou dans l’une de ces communes de l’ouest toulousain ? L’agence est toute proche :</p>
        <ul>
          <li><strong>Toulouse</strong>, notamment ses quartiers ouest ;</li>
          <li><strong>Blagnac</strong> ;</li>
          <li><strong>Tournefeuille</strong> ;</li>
          <li><strong>Cornebarrieu</strong> ;</li>
          <li><strong>Pibrac</strong> ;</li>
          <li><strong>Plaisance-du-Touch</strong>.</li>
        </ul>
        <p>Vous pouvez bien sûr louer chez nous quel que soit votre lieu de départ ou de destination : rien ne vous empêche de prendre la route pour un déménagement à l’autre bout de la France, tant que le véhicule revient à l’agence à la date prévue.</p>

        <h2>Depuis les quartiers de Toulouse</h2>
        <p>
          L’agence se trouve du côté ouest de Toulouse. Elle est donc particulièrement pratique si vous habitez ou travaillez dans les quartiers de l’ouest toulousain, comme <strong>Saint-Martin-du-Touch</strong>, <strong>Lardenne</strong>,{' '}
          <strong>Purpan</strong>, <strong>Les Arènes</strong> ou <strong>Saint-Cyprien</strong>. Elle reste bien sûr ouverte à tous les Toulousains, quel que soit leur quartier : beaucoup de nos clients viennent chercher un utilitaire chez
          nous pour un déménagement à l’intérieur de Toulouse ou vers une autre ville.
        </p>

        <h2>Louer un utilitaire à Toulouse : pour quoi faire ?</h2>
        <ul>
          <li>
            <strong>Déménager dans Toulouse</strong> ou quitter la ville : voir nos conseils pour <Link href="/location-utilitaire-demenagement-toulouse">un déménagement en utilitaire</Link>.
          </li>
          <li>
            <strong>Rapporter un achat volumineux</strong> : meubles, électroménager, matériaux de bricolage.
          </li>
          <li>
            <strong>Vider une cave ou un garage</strong> et faire un aller-retour à la déchèterie.
          </li>
          <li>
            <strong>Assurer une livraison ou un événement</strong> pour votre activité professionnelle.
          </li>
        </ul>

        <h2>Quels véhicules louer ?</h2>
        <ul>
          <li>
            Des <Link href="/location-fourgon-toulouse">fourgons</Link> qui se conduisent avec le permis B, pour les transports du quotidien et les petits déménagements.
          </li>
          <li>
            Un <Link href="/location-camion-hayon-toulouse">camion caisse avec hayon</Link> pour les déménagements complets et les charges lourdes.
          </li>
          <li>
            Des <Link href="/location-camion-toulouse">camions porteurs</Link> pour les très gros volumes, avec un permis poids lourd.
          </li>
          <li>
            Une formule <Link href="/avec-chauffeur">avec chauffeur</Link>, sur demande, si vous préférez ne pas conduire.
          </li>
        </ul>

        <h2>Réserver en ligne, simplement</h2>
        <p>
          Choisissez vos dates, comparez les véhicules disponibles et leur prix total, puis envoyez votre demande. Vous recevez un numéro de réservation et un lien de suivi personnel pour régler en ligne et suivre votre dossier. Les informations
          pratiques sont sur la page <Link href="/agence">L’agence</Link>.
        </p>
      </Prose>

      <VehicleGrid categories={['fourgon', 'caisse_hayon', 'camion']} title="Les véhicules disponibles à Toulouse" />

      <PageFaq
        items={[
          ['Où louer un utilitaire à Toulouse ?', 'Chez IllicoShop, dans l’ouest de l’agglomération toulousaine. Vous réservez en ligne en choisissant vos dates, puis vous récupérez et rendez le véhicule à l’agence.'],
          ['Où se trouve l’agence de location ?', `L’agence IllicoShop est située ${a.address}, ${a.zip} ${a.city}, dans l’ouest de l’agglomération toulousaine.`],
          ['Puis-je louer à Toulouse pour un trajet hors de la région ?', 'Oui. Vous êtes libre de votre itinéraire : le véhicule doit simplement être rendu à l’agence de Toulouse à la date et à l’heure prévues.'],
          ['Peut-on rendre le véhicule dans une autre ville ?', 'Non, le retrait et le retour se font tous les deux à l’agence de Toulouse.'],
          ['Comment réserver ?', 'En ligne, en choisissant vos dates puis votre véhicule. Votre demande est validée par l’agence et vous suivez tout depuis votre lien personnel.'],
        ]}
      />
      <BookingCta />
      <RelatedLinks current={PATH} />
    </>
  );
}
