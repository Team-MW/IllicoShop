'use client';

/** Dernier filet de sécurité, si la mise en page elle-même échoue. Styles en ligne : rien d'autre n'est garanti chargé. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center', background: '#f5f6f1', color: '#0c1222' }}>
        <h1 style={{ fontSize: 28, margin: 0 }}>Le site est momentanément indisponible</h1>
        <p style={{ maxWidth: 420, margin: 0, color: '#5a6373' }}>Réessayez dans un instant. Si le problème continue, contactez l’agence.</p>
        <button type="button" onClick={reset} style={{ padding: '10px 20px', borderRadius: 999, border: 0, background: '#0c1222', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
          Réessayer
        </button>
      </body>
    </html>
  );
}
