-- IllicoShop · 003 · Vues de consultation (lecture seule)
-- Nécessite 001 et le mode SUPABASE_STATE=table. Sans danger à relancer.
--
-- Ces vues présentent les données JSON sous forme de tableaux classiques, pour les consulter
-- dans Supabase (Table Editor) ou faire des exports. Elles ne servent qu'à LIRE : les
-- modifications passent toujours par l'application (contrôles, audit).
-- Les montants sont en euros ; les dates sont à l'heure de Paris.
--
-- security_invoker = true : les vues respectent la protection de la table (RLS),
-- elles ne sont donc pas lisibles avec la clé publique.

create or replace view public.v_vehicules with (security_invoker = true) as
select
  v->>'id'                                  as code,
  v->>'name'                                as nom,
  v->>'category'                            as categorie,
  v->>'status'                              as etat,
  (v->>'confirmed')::boolean                as confirme_par_agence,
  v->>'plate'                               as immatriculation,
  (v->>'pricePerDayCents')::numeric / 100   as prix_jour_eur,
  (v->>'depositCents')::numeric / 100       as caution_eur          -- NULL = à confirmer (jamais 0 par défaut)
from public.illico_state s, jsonb_array_elements(s.data->'vehicles') v
where s.id = 'db';

create or replace view public.v_reservations with (security_invoker = true) as
select
  r->>'number'                                                               as numero,
  r->>'status'                                                               as statut,
  r->>'source'                                                               as origine,
  r->>'vehicleId'                                                            as vehicule_code,
  r->>'vehicleName'                                                          as vehicule,
  to_timestamp((r->>'startUtc')::bigint / 1000.0) at time zone 'Europe/Paris' as depart,
  to_timestamp((r->>'endUtc')::bigint / 1000.0)   at time zone 'Europe/Paris' as retour,
  (r->'quote'->>'days')::int                                                 as jours_factures,
  (r->'quote'->>'totalCents')::numeric / 100                                 as total_eur,
  (r->>'depositCents')::numeric / 100                                        as caution_eur,
  r->'customer'->>'name'                                                     as client,
  r->'customer'->>'email'                                                    as client_email,
  r->'customer'->>'phone'                                                    as client_telephone,
  (r->'contract'->>'signedAt') is not null                                   as contrat_signe,
  coalesce(jsonb_array_length(r->'documents'), 0)                            as nb_documents,
  to_timestamp((r->>'createdAt')::bigint / 1000.0) at time zone 'Europe/Paris' as cree_le,
  r->>'id'                                                                   as id_interne
from public.illico_state s, jsonb_array_elements(s.data->'reservations') r
where s.id = 'db';

create or replace view public.v_paiements with (security_invoker = true) as
select
  res.numero                                                                  as reservation,
  p->>'kind'                                                                  as type,        -- payment | refund
  p->>'method'                                                                as moyen,       -- stripe | simulation | tpe | manuel
  p->>'status'                                                                as etat,
  (p->>'amountCents')::numeric / 100                                          as montant_eur,
  p->>'tpeRef'                                                                as ticket_tpe,
  p->>'last4'                                                                 as carte_4_derniers,
  (p->>'reconciled')::boolean                                                 as rapproche,
  p->>'providerPaymentIntentId'                                               as reference_prestataire,
  to_timestamp((p->>'createdAt')::bigint / 1000.0) at time zone 'Europe/Paris' as date
from public.illico_state s
cross join jsonb_array_elements(s.data->'payments') p
left join public.v_reservations res on res.id_interne = p->>'reservationId'
where s.id = 'db';

create or replace view public.v_cautions with (security_invoker = true) as
select
  res.numero                                                                    as reservation,
  d->>'method'                                                                  as moyen,
  d->>'status'                                                                  as etat,       -- requested | pending | authorized | captured | released…
  (d->>'amountCents')::numeric / 100                                            as montant_eur,
  (d->>'capturedCents')::numeric / 100                                          as encaisse_eur,
  to_timestamp((d->>'expiresAt')::bigint / 1000.0) at time zone 'Europe/Paris'  as valable_jusqu_au,
  to_timestamp((d->>'createdAt')::bigint / 1000.0) at time zone 'Europe/Paris'  as date
from public.illico_state s
cross join jsonb_array_elements(s.data->'deposits') d
left join public.v_reservations res on res.id_interne = d->>'reservationId'
where s.id = 'db';

create or replace view public.v_audit with (security_invoker = true) as
select
  to_timestamp((a->>'at')::bigint / 1000.0) at time zone 'Europe/Paris' as date,
  a->>'userEmail'                                                       as auteur,
  a->>'action'                                                          as action,
  a->>'target'                                                          as cible,
  a->>'detail'                                                          as detail
from public.illico_state s, jsonb_array_elements(s.data->'audit') a
where s.id = 'db'
order by 1 desc;

revoke all on public.v_vehicules, public.v_reservations, public.v_paiements, public.v_cautions, public.v_audit from anon, authenticated;

-- Exemples :
--   select * from v_reservations order by depart desc;
--   select reservation, sum(montant_eur) from v_paiements where type = 'payment' and etat = 'succeeded' group by 1;
