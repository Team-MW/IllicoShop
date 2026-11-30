import { Footer, Header } from '@/components/SiteChrome';
import { getStore } from '@/lib/db';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const db = await getStore().read();
  const settings = db.settings;
  const trailers = db.vehicles.some((v) => v.status === 'publie' && v.category === 'remorque');
  return (
    <>
      <Header trailers={trailers} />
      <main>{children}</main>
      <Footer settings={settings} />
    </>
  );
}
