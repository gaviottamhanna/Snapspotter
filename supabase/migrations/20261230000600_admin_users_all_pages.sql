-- Owner, 30 Dec 2026: in Admin → Users, tap an account to see its page (models, influencers and agencies too).
CREATE OR REPLACE FUNCTION public.admin_users()
 RETURNS TABLE(id uuid, full_name text, email text, phone text, roles text[], language text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, account_status text, id_verified boolean, pages json)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select p.id, p.full_name, coalesce(p.email, u.email)::text,
         case when coalesce(btrim(p.phone), '') = '' then null else concat_ws(' ', p.country_code, p.phone) end::text,
         p.roles::text[], p.language, p.created_at, u.last_sign_in_at, p.account_status,
         exists (select 1 from public.verified_users v where v.user_id = p.id),
         coalesce((
           select json_agg(json_build_object('kind', x.kind, 'id', x.id, 'name', x.name, 'plan', s.plan, 'tier', s.tier))
           from (
             select 'photographer' kind, ph.id, ph.name from photographers ph where ph.owner_id = p.id
             union all select 'studio', st.id, st.name from studios st where st.owner_id = p.id
             union all select 'place', pl.id, pl.name from places pl where pl.owner_id = p.id
             union all select 'model', m.id::text, m.name from models m where m.owner_id = p.id
             union all select 'creator', c.id, c.name from creators c where c.owner_id = p.id
             union all select 'agency', a.id::text, a.name from agencies a where a.owner_id = p.id
           ) x
           left join subscriptions s on s.page_kind::text = x.kind and s.page_id = x.id
         ), '[]'::json)
  from profiles p
  left join auth.users u on u.id = p.id
  order by p.created_at desc;
end $function$

;
