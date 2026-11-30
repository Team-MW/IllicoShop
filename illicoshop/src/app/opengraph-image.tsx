import { ImageResponse } from 'next/og';

export const alt = 'IllicoShop — Location d’utilitaires à Colomiers, près de Toulouse';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Image d'aperçu par défaut lors d'un partage (réseaux sociaux, messageries). */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0c1222', color: '#fff', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 44, fontWeight: 800 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: '#d4f53c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="#0c1222">
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
            </svg>
          </div>
          <div style={{ display: 'flex' }}>
            illico<span style={{ color: '#d4f53c' }}>shop</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Location d’utilitaires</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: '#d4f53c' }}>à Colomiers, près de Toulouse</div>
          <div style={{ marginTop: 28, fontSize: 30, color: 'rgba(255,255,255,0.7)' }}>Fourgons · Camions avec hayon · Camions porteurs — réservation en ligne</div>
        </div>
      </div>
    ),
    size,
  );
}
