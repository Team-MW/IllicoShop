// Au démarrage du serveur : en production, une configuration incomplète arrête tout.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { assertConfig, getConfig, paymentProviderName } = await import('./lib/config');
  const { storageKind } = await import('./lib/db');
  assertConfig();
  const cfg = getConfig();
  console.log(`[illicoshop] mode ${cfg.mode} · paiement : ${paymentProviderName(cfg)} · données : ${storageKind() === 'fichier' ? cfg.dataDir : storageKind()}${cfg.ephemeralStorage ? ' (TEMPORAIRE, non persistant)' : ''}`);
}
