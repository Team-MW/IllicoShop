import Link from 'next/link';
import { BookingCta, ContentHero, HeroActions, PageFaq, Prose, RelatedLinks, VehicleGrid } from '@/components/ContentPage';
import { pageMeta } from '@/lib/seo';

const PATH = '/location-fourgon';

export const metadata = pageMeta({
  title: 'Location de fourgon à Colomiers, près de Toulouse',
  description: 'Louez un fourgon utilitaire à Colomiers : Renault Master, Peugeot Boxer, Fiat Ducato, Mercedes Sprinter, Iveco. Permis B, réservation en ligne, prix total affiché.',
  path: PATH,
  image: '/vehicles/renault-master-1.jpg',
});

export default function Page() {
  return (
    <>
      <ContentHero
        crumbs={[{ label: 'Utilitaires', href: '/catalogue' }, { label: 'Location de fourgon' }]}
        eyebrow="Location de fourgon"
        title="Location de fourgon à Colomiers"
        intro="Un déménagement, un meuble à récupérer, du matériel à livrer ? Louez un fourgon tôlé à Colomiers, aux portes de Toulouse, et réservez-le en ligne en quelques minutes."
      >
        <HeroActions />
      </ContentHero>

      <VehicleGrid categories={['fourgon']} title="Nos fourgons à louer" />

      <Prose>
        <h2>Un fourgon pour quels besoins ?</h2>
        <p>
          Le fourgon tôlé est l’utilitaire le plus polyvalent. Son espace de chargement fermé protège vos affaires de la pluie et des regards, et ses portes arrière à double battant, complétées par une porte latérale coulissante, facilitent le
          chargement. Il convient aussi bien aux particuliers qu’aux professionnels :
        </p>
        <ul>
          <li>le <strong>déménagement</strong> d’un studio ou d’un petit appartement ;</li>
          <li>le transport d’un <strong>canapé, d’un lit ou d’électroménager</strong> acheté en magasin ou d’occasion ;</li>
          <li>l’évacuation d’encombrants ou de déchets verts vers la déchèterie ;</li>
          <li>la livraison de <strong>matériel et de marchandises</strong> pour un chantier, un salon ou un marché.</li>
        </ul>

        <h2>Quel volume choisir ?</h2>
        <p>
          Les fourgons se distinguent par leur longueur et leur hauteur. Selon la version, le volume utile d’un fourgon comme le Renault Master, le Peugeot Boxer, le Fiat Ducato ou le Mercedes Sprinter va d’environ 8 m³ à 17 m³. À titre de repère, un
          fourgon de taille intermédiaire, autour de 10 à 12 m³, permet généralement de déménager un studio ou un deux-pièces peu meublé. Pour un logement plus grand, mieux vaut prévoir un grand volume ou un{' '}
          <Link href="/location-camion-hayon">camion avec hayon</Link>.
        </p>
        <p>
          Vous hésitez ? Notre guide <Link href="/guide/quel-utilitaire-choisir">Quel utilitaire choisir ?</Link> donne des ordres de grandeur par type de logement.
        </p>

        <h2>Un fourgon se conduit-il avec le permis B ?</h2>
        <p>
          Oui, dans la grande majorité des cas. Le permis B autorise la conduite des véhicules dont le poids total autorisé en charge (PTAC) ne dépasse pas 3,5 tonnes, ce qui est le cas des fourgons de location courants. Le permis requis est indiqué
          sur la fiche de chaque véhicule. Pour en savoir plus, consultez <Link href="/guide/permis-utilitaire">Quel permis pour conduire un utilitaire ?</Link>
        </p>

        <h2>Comment se passe la location ?</h2>
        <ol>
          <li>Vous indiquez vos dates de départ et de retour : seuls les fourgons disponibles sont proposés.</li>
          <li>Vous voyez le <strong>prix total</strong> de la location avant de réserver. La caution est toujours indiquée à part.</li>
          <li>Vous envoyez votre demande en ligne et recevez un lien de suivi personnel.</li>
          <li>Le jour du départ, vous présentez votre permis et une pièce d’identité à l’agence de Colomiers, puis vous prenez la route.</li>
        </ol>
        <p>Pour les véhicules affichés « tarif sur demande », contactez directement l’agence : elle vous indique le prix et la disponibilité sur vos dates.</p>
      </Prose>

      <PageFaq
        items={[
          ['Faut-il un permis spécial pour louer un fourgon ?', 'Non : les fourgons dont le poids total autorisé en charge ne dépasse pas 3,5 tonnes se conduisent avec le permis B. Le permis requis est précisé sur la fiche de chaque véhicule.'],
          ['Comment est calculé le prix de la location ?', 'Le prix par jour est multiplié par le nombre de jours : chaque tranche de 24 heures commencée compte pour un jour. Le total affiché avant de réserver est celui que vous payez ; la caution est indiquée séparément.'],
          ['Puis-je louer un fourgon pour quelques heures seulement ?', 'La location est facturée au minimum une journée. Vous pouvez tout à fait rendre le véhicule plus tôt.'],
          ['Où récupérer le fourgon ?', 'À l’agence IllicoShop, 3 rue Émile Baudot à Colomiers (31770), dans le secteur ouest de Toulouse. Le retour se fait au même endroit.'],
        ]}
      />
      <BookingCta />
      <RelatedLinks current={PATH} />
    </>
  );
}
