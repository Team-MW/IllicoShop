export function LegalPage({ title, children, draft = true, lead }: { title: string; children: React.ReactNode; /** Affiche l'avertissement « modèle à faire valider ». */ draft?: boolean; lead?: React.ReactNode }) {
  return (
    <div className="container-page max-w-3xl pt-8 sm:pt-12">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {lead && <p className="mt-3 text-sm text-muted">{lead}</p>}
      {draft && <p className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <strong>Modèle à faire valider.</strong> Ce texte est une trame de travail : il doit être relu, complété et validé par l’agence et son conseil juridique avant la mise en ligne. Les éléments marqués « à confirmer » ne sont pas encore renseignés.
      </p>}
      <div className="prose-legal mt-6">{children}</div>
    </div>
  );
}
