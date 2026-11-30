-- IllicoShop · 002 · Espaces de stockage privés
-- L'application crée ces deux espaces toute seule au premier besoin ; ce script sert à les
-- créer à l'avance et, surtout, à GARANTIR qu'ils sont privés. Sans danger à relancer.
--
--   illicoshop-documents : pièces des dossiers clients (identité, permis, justificatifs)
--   illicoshop-state     : sauvegardes versionnées de la base (mode « stockage »)
--
-- Aucune règle d'accès n'est créée sur storage.objects : ces fichiers ne sont donc
-- accessibles qu'au serveur de l'application (clé secrète), jamais depuis un navigateur.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('illicoshop-documents', 'illicoshop-documents', false, 4194304, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('illicoshop-state',     'illicoshop-state',     false, null,    null)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
