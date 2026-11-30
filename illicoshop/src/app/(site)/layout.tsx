import { DemoBanner, Footer, Header } from '@/components/SiteChrome';
import { getConfig, paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = getStore().read().settings;
  const demo = getConfig().mode === 'demo' && paymentProviderName() === 'simulation';
  return (
    <>
      {demo && <DemoBanner />}
      <Header />
      <main>{children}</main>
      <Footer settings={settings} />
    </>
  );
}
