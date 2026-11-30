-- IllicoShop · 001 · Table d'état de l'application
-- À exécuter une fois dans Supabase : SQL Editor > New query > coller > Run.
-- Sans danger à relancer (idempotent).
--
-- L'application enregistre toute sa base (véhicules, réservations, paiements, cautions,
-- utilisateurs, journal d'audit…) dans UNE ligne JSON, protégée par un numéro de version :
-- une écriture ne passe que si la version n'a pas changé depuis la lecture, ce qui empêche
-- deux serveurs d'écraser le travail l'un de l'autre (pas de double réservation).
--
-- Après exécution, ajoutez SUPABASE_STATE=table dans les variables d'environnement
-- (fichier .env.local en local, réglages du projet sur Vercel). Au premier démarrage,
-- l'application recopie automatiquement dans cette table les données déjà présentes
-- dans le stockage Supabase.

create table if not exists public.illico_state (
  id          text primary key,
  version     bigint      not null default 1,
  data        jsonb       not null,
  updated_at  timestamptz not null default now()
);

comment on table public.illico_state is 'IllicoShop : état complet de l''application (une ligne JSON versionnée par environnement).';

-- Sécurité : RLS activée SANS aucune règle = personne ne peut lire ni écrire avec la clé
-- publique. Seul le serveur de l'application y accède, avec la clé secrète (sb_secret_…).
alter table public.illico_state enable row level security;
revoke all on table public.illico_state from anon, authenticated;
