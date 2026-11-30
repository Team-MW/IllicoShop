import { Footer, Header } from '@/components/SiteChrome';
import { getStore } from '@/lib/db';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = (await getStore().read()).settings;
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer settings={settings} />
    </>
  );
}
