'use client';

import { useEffect } from 'react';

/** Efface le brouillon du parcours départ / retour gardé sur ce téléphone, une fois le parcours réellement enregistré. */
export function ClearDraft({ id, mode }: { id: string; mode: 'depart' | 'retour' }) {
  useEffect(() => {
    try {
      sessionStorage.removeItem(`illico-parcours:${id}:${mode}`);
    } catch {
      /* stockage indisponible */
    }
  }, [id, mode]);
  return null;
}
