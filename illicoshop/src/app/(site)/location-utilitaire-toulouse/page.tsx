import Link from 'next/link';
import { BookingCta, ContentHero, HeroActions, PageFaq, Prose, RelatedLinks, VehicleGrid } from '@/components/ContentPage';
import { getStore } from '@/lib/db';
import { pageMeta } from '@/lib/seo';

const PATH = '/location-utilitaire-toulouse';

export const metadata = pageMeta({
  title: 'Louer un utilitaire à Toulouse ouest',
  description: 'Location de fourgons et de camions à Toulouse : pour Toulouse, Blagnac, Tournefeuille, Cornebarrieu, Pibrac, Plaisance-du-Touch.',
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

        <h2>Quels véhicules louer ?</h2>
        <ul>
          <li>
            Des <Link href="/location-fourgon">fourgons</Link> qui se conduisent avec le permis B, pour les transports du quotidien et les petits déménagements.
          </li>
          <li>
            Un <Link href="/location-camion-hayon">camion caisse avec hayon</Link> pour les déménagements complets et les charges lourdes.
          </li>
          <li>
            Des <Link href="/location-camion">camions porteurs</Link> pour les très gros volumes, avec un permis poids lourd.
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
