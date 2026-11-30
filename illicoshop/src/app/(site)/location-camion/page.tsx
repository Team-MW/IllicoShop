import Link from 'next/link';
import { BookingCta, ContentHero, HeroActions, PageFaq, Prose, RelatedLinks, VehicleGrid } from '@/components/ContentPage';
import { pageMeta } from '@/lib/seo';

const PATH = '/location-camion';

export const metadata = pageMeta({
  title: 'Location de camion poids lourd à Colomiers (Toulouse)',
  description: 'Location de camions porteurs à Colomiers, près de Toulouse : Renault Midlum et Renault Premium pour les gros volumes et les charges importantes. Permis C1 ou C.',
  path: PATH,
  image: '/vehicles/renault-premium-1.jpg',
});

export default function Page() {
  return (
    <>
      <ContentHero
        crumbs={[{ label: 'Utilitaires', href: '/catalogue' }, { label: 'Camions poids lourds' }]}
        eyebrow="Camions porteurs"
        title="Location de camion poids lourd à Colomiers"
        intro="Quand un utilitaire ne suffit plus : des camions porteurs avec caisse pour les très gros volumes et les charges importantes, à louer près de Toulouse."
      >
        <HeroActions />
      </ContentHero>

      <VehicleGrid categories={['camion']} title="Nos camions porteurs" />

      <Prose>
        <h2>Pour quels transports ?</h2>
        <p>Un camion porteur prend le relais lorsque le volume ou le poids dépasse ce qu’un utilitaire de 3,5 tonnes peut emporter :</p>
        <ul>
          <li>déménagement d’une maison ou de locaux professionnels en un seul trajet ;</li>
          <li>transport de palettes, de matériaux ou de machines ;</li>
          <li>logistique d’un événement, d’un chantier ou d’une tournée.</li>
        </ul>

        <h2>Un permis poids lourd est nécessaire</h2>
        <p>
          Ces camions dépassent 3,5 tonnes de poids total autorisé en charge : <strong>ils ne se conduisent pas avec le permis B</strong>.
        </p>
        <ul>
          <li><strong>Permis C1</strong> : véhicules de plus de 3,5 tonnes et jusqu’à 7,5 tonnes de PTAC.</li>
          <li><strong>Permis C</strong> : véhicules de plus de 3,5 tonnes, sans limite haute de PTAC.</li>
        </ul>
        <p>
          Le permis exact dépend du poids du véhicule loué : il est précisé sur sa fiche et confirmé par l’agence avant la location. Les conducteurs professionnels doivent par ailleurs respecter la réglementation qui leur est propre (formation,
          temps de conduite). Notre guide <Link href="/guide/permis-utilitaire">Quel permis pour conduire un utilitaire ?</Link> fait le point.
        </p>

        <h2>Tarifs et réservation</h2>
        <p>
          La location d’un camion porteur se prépare avec l’agence : selon le véhicule, la durée et l’usage, elle vous communique le tarif, la caution et les conditions. Les camions sont affichés « tarif sur demande » :{' '}
          <Link href="/agence">contactez l’agence</Link> pour obtenir un devis.
        </p>
        <p>
          Vous n’avez pas le permis poids lourd ? Regardez du côté du <Link href="/location-camion-hayon">camion avec hayon</Link>, qui se conduit avec le permis B, ou de notre formule{' '}
          <Link href="/avec-chauffeur">avec chauffeur</Link>.
        </p>
      </Prose>

      <PageFaq
        items={[
          ['Peut-on louer un camion poids lourd avec le permis B ?', 'Non. Au-delà de 3,5 tonnes de poids total autorisé en charge, il faut un permis C1 (jusqu’à 7,5 tonnes) ou un permis C. Avec le permis B, orientez-vous vers un fourgon ou un camion caisse de 3,5 tonnes.'],
          ['Comment connaître le prix d’un camion ?', 'Les camions porteurs sont proposés sur devis. Contactez l’agence en indiquant vos dates et votre besoin : elle vous communique le tarif et la caution.'],
          ['Je n’ai pas le permis C, que faire ?', 'Vous pouvez louer un camion caisse avec hayon qui se conduit avec le permis B, effectuer plusieurs trajets, ou demander un utilitaire avec chauffeur.'],
        ]}
      />
      <BookingCta title="Un besoin précis ?" text="Décrivez votre transport à l’agence : elle vous oriente vers le bon véhicule et vous envoie un devis." />
      <RelatedLinks current={PATH} />
    </>
  );
}
