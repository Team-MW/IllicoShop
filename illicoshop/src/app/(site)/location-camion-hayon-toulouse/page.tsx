import Link from 'next/link';
import { BookingCta, ContentHero, HeroActions, PageFaq, Prose, RelatedLinks, VehicleGrid } from '@/components/ContentPage';
import { pageMeta } from '@/lib/seo';

const PATH = '/location-camion-hayon-toulouse';

export const metadata = pageMeta({
  title: 'Location camion avec hayon à Toulouse',
  description: 'Location de camion avec hayon à Toulouse : le hayon élévateur charge sans effort meubles et électroménager. Le véhicule idéal pour déménager.',
  path: PATH,
});

export default function Page() {
  return (
    <>
      <ContentHero
        crumbs={[{ label: 'Utilitaires', href: '/catalogue' }, { label: 'Camion avec hayon' }]}
        eyebrow="Camion caisse avec hayon"
        title="Location de camion avec hayon à Toulouse"
        intro="Pour un déménagement complet ou des charges lourdes, le camion caisse avec hayon élévateur vous évite de porter : la plateforme monte vos meubles et vos appareils à hauteur du plancher."
      >
        <HeroActions />
      </ContentHero>

      <VehicleGrid categories={['caisse_hayon']} title="Nos camions avec hayon" emptyText="Le camion caisse avec hayon se réserve pour l’instant directement auprès de l’agence : contactez-la pour connaître sa disponibilité et son tarif sur vos dates." />

      <Prose>
        <h2>À quoi sert le hayon élévateur ?</h2>
        <p>
          Le hayon est une plateforme motorisée fixée à l’arrière du camion. Posée au sol, elle reçoit la charge ; d’une simple pression sur la commande, elle la soulève jusqu’au niveau de la caisse. Vous chargez ainsi sans effort, et sans risque
          pour votre dos, tout ce qui est lourd ou encombrant :
        </p>
        <ul>
          <li>lave-linge, réfrigérateur, congélateur, cuisinière ;</li>
          <li>armoires, buffets, canapés, pianos droits ;</li>
          <li>palettes, machines, matériel de chantier ou de réception.</li>
        </ul>

        <h2>Camion caisse ou fourgon : que choisir ?</h2>
        <p>
          La caisse d’un camion de déménagement est un volume rectangulaire, aux parois droites, sans passages de roues gênants : on y range les cartons et les meubles beaucoup plus facilement que dans un fourgon. Elle offre aussi un volume
          nettement supérieur, souvent de l’ordre de 20 m³ pour un modèle qui se conduit avec le permis B.
        </p>
        <p>
          Choisissez plutôt un <Link href="/location-fourgon-toulouse">fourgon</Link> pour un petit volume ou un transport ponctuel, et un camion avec hayon dès que vous déménagez un logement de plusieurs pièces ou que vous transportez des objets lourds.
          Notre guide <Link href="/guide/quel-utilitaire-choisir">Quel utilitaire choisir ?</Link> vous aide à estimer le volume nécessaire.
        </p>

        <h2>Bien utiliser le hayon</h2>
        <ul>
          <li>Stationnez sur un sol plat et stable, frein à main serré, avant d’actionner le hayon.</li>
          <li>Centrez la charge sur la plateforme et ne dépassez pas la charge maximale indiquée sur le hayon.</li>
          <li>Tenez-vous sur le côté pendant la montée et la descente, jamais sous la plateforme.</li>
          <li>Repliez et verrouillez le hayon avant de reprendre la route.</li>
        </ul>
        <p>L’agence vous montre le fonctionnement du hayon à la remise des clés.</p>

        <h2>Permis et conduite</h2>
        <p>
          Un camion caisse dont le poids total autorisé en charge ne dépasse pas 3,5 tonnes se conduit avec le permis B ; le permis requis figure sur la fiche du véhicule. Pensez à la hauteur du véhicule : repérez les limitations de hauteur des
          parkings, des ponts et des stations-service, et prenez des virages larges. Plus de détails dans notre guide <Link href="/guide/permis-utilitaire">sur le permis</Link>.
        </p>
      </Prose>

      <PageFaq
        items={[
          ['Peut-on conduire un camion avec hayon avec le permis B ?', 'Oui, si le poids total autorisé en charge du camion ne dépasse pas 3,5 tonnes. Le permis requis est indiqué sur la fiche de chaque véhicule.'],
          ['Le hayon est-il difficile à utiliser ?', 'Non. Il se commande par un boîtier à deux boutons, montée et descente. L’agence vous en explique le fonctionnement et les règles de sécurité au départ.'],
          ['Quel volume pour déménager un appartement ?', 'À titre indicatif, un camion d’environ 20 m³ convient souvent pour un logement de deux à trois pièces. Le volume réel dépend de votre mobilier : en cas de doute, prévoyez plus grand ou un second trajet.'],
          ['La caution est-elle débitée ?', 'Non. La caution prend la forme d’une empreinte bancaire : la somme est bloquée sur votre carte sans être prélevée, puis libérée au retour du véhicule en l’absence de dommage.'],
        ]}
      />
      <BookingCta />
      <RelatedLinks current={PATH} />
    </>
  );
}
