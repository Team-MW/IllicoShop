import { ImageResponse } from 'next/og';
import { logoSvg } from '@/components/LogoMark';

export const alt = 'IllicoShop — Location d’utilitaires à Toulouse';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Image d'aperçu par défaut lors d'un partage (réseaux sociaux, messageries). */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0c1222', color: '#fff', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 44, fontWeight: 800 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img width={80} height={80} alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg('lime'))}`} />
          <div style={{ display: 'flex' }}>
            illico<span style={{ color: '#d4f53c' }}>shop</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Location d’utilitaires</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: '#d4f53c' }}>à Toulouse</div>
          <div style={{ marginTop: 28, fontSize: 30, color: 'rgba(255,255,255,0.7)' }}>Fourgons · Camions avec hayon · Camions porteurs — réservation en ligne</div>
        </div>
      </div>
    ),
    size,
  );
}
