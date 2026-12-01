/** Affiché instantanément pendant le chargement d'un écran de l'espace agence. */
export default function PanelLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <div className="mb-6 flex items-center gap-3">
        <span className="size-5 animate-spin rounded-full border-2 border-ink/20 border-t-ink" aria-hidden="true" />
        <p className="text-sm font-semibold text-muted">Chargement…</p>
      </div>
      <div className="animate-pulse space-y-5">
        <div className="h-9 w-64 max-w-full rounded-lg bg-ink/10" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-ink/[0.07]" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-ink/[0.07]" />
        <div className="h-40 rounded-2xl bg-ink/[0.07]" />
      </div>
    </div>
  );
}
