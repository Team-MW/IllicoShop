'use client';

import { useState } from 'react';

/** Copie un texte (ex. le numéro de réservation) dans le presse-papiers, avec un retour visible « Copié ». */
export function CopyButton({ text, label = 'Copier', className = 'btn btn-outline btn-sm' }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Navigateur sans accès au presse-papiers : ancienne méthode, par sélection.
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button type="button" onClick={copy} className={className} aria-live="polite">
      {done ? 'Copié ✓' : label}
    </button>
  );
}
