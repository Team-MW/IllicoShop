import { Footer, Header } from '@/components/SiteChrome';
import { NavProgress } from '@/components/NavProgress';
import { getStore } from '@/lib/db';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const db = await getStore().read();
  const settings = db.settings;
  const trailers = db.vehicles.some((v) => v.status === 'publie' && v.category === 'remorque');
  return (
    <>
      <NavProgress />
      {/* Accessibilité : au clavier, permet de sauter directement le menu. */}
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink">
        Aller au contenu
      </a>
      <p className="bg-black px-4 py-2 text-center text-xs font-semibold text-white sm:text-sm">
        Réservation en ligne en quelques minutes. <span className="text-lime">Prix total affiché.</span>
      </p>
      <Header trailers={trailers} />
      <main id="contenu">{children}</main>
      <Footer settings={settings} />
    </>
  );
}
