'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import { IDLE, type ActionState } from '@/lib/action';

/** Indique aux boutons qu'un envoi est en cours (les formulaires sont envoyés sans rechargement). */
const PendingContext = createContext(false);

/**
 * Envoie le formulaire à l'action SANS laisser React le vider ensuite : après un refus
 * (« véhicule plus disponible », montant invalide…), la saisie de l'utilisateur est conservée.
 * Sans JavaScript, le formulaire reste envoyé normalement grâce à l'attribut `action`.
 */
export function useKeepValuesSubmit(formAction: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // Le bouton cliqué fait partie de l'envoi (ex. « Réserver et payer ») : on reporte son nom et sa valeur.
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.name) fd.set(submitter.name, submitter.value);
    startTransition(() => formAction(fd));
  };
}

export function PendingProvider({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>;
}

export function SubmitButton({ children, className = 'btn btn-dark', confirm }: { children: React.ReactNode; className?: string; confirm?: string }) {
  const status = useFormStatus();
  const pending = useContext(PendingContext) || status.pending;
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? 'Un instant…' : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? 'status' : 'alert'} className={`rounded-xl px-3.5 py-2.5 text-sm font-medium print:hidden ${state.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-800'}`}>
      {state.message}
    </p>
  );
}

/** Formulaire relié à une Server Action : affiche le message renvoyé et se vide après un succès. */
export function ActionForm({
  action,
  children,
  className = 'space-y-3',
  resetOnSuccess = false,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  const onSubmit = useKeepValuesSubmit(formAction);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state.ok && state.ts) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} onSubmit={onSubmit} className={className}>
      <PendingProvider pending={pending}>{children}</PendingProvider>
      <FormMessage state={state} />
    </form>
  );
}

/** Réinterroge le serveur à intervalle régulier (attente de confirmation d'un paiement). */
export function AutoRefresh({ everyMs = 2500, max = 40 }: { everyMs?: number; max?: number }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      if (n > max) clearInterval(t);
      else router.refresh();
    }, everyMs);
    return () => clearInterval(t);
  }, [router, everyMs, max]);
  return null;
}
