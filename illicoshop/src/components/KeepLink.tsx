'use client';

import { useState } from 'react';

/** Aide le client à ne pas perdre son lien de suivi : copie en un clic, ou envoi à lui-même par e-mail. */
export function KeepLink({ url, email, number }: { url: string; email: string; number: string }) {
  const [copied, setCopied] = useState(false);
  const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Ma réservation ${number} — lien de suivi`)}&body=${encodeURIComponent(`Lien de suivi de ma réservation ${number} (à conserver, ne pas partager) :\n\n${url}\n`)}`;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      <input readOnly value={url} aria-label="Lien de suivi" onFocus={(e) => e.currentTarget.select()} className="col-span-2 min-w-0 rounded-xl border border-ink/20 bg-white/70 px-3 py-2.5 font-mono text-base sm:flex-1 lg:text-xs" />
      <button
        type="button"
        className="btn btn-dark btn-sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? 'Lien copié ✓' : 'Copier le lien'}
      </button>
      <a href={mailto} className="btn btn-outline btn-sm">
        Par e-mail
      </a>
    </div>
  );
}
