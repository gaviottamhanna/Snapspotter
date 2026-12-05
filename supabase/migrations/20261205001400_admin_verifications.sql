-- Section 8: what the Admin → ID checks screen reads.
-- One row per person waiting (or, with p_status, decided), with their name, roles and pages,
-- and the private file paths the admin's app opens with short-lived signed links.

create or replace function public.admin_verifications(p_status text default 'pending')
returns table (
  user_id uuid,
  full_name text,
  email text,
  roles text[],
  pages text[],
  status text,
  front_path text,
  back_path text,
  selfie_path text,
  reason text,
  submitted_at timestamptz,
  decided_at timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select v.user_id, p.full_name, p.email, p.roles,
    array_remove(array[
      (select ph.name from photographers ph where ph.owner_id = v.user_id limit 1),
      (select st.name from studios st where st.owner_id = v.user_id limit 1),
      (select cr.name from creators cr where cr.owner_id = v.user_id limit 1)], null),
    v.status, v.front_path, v.back_path, v.selfie_path, v.reason, v.submitted_at, v.decided_at
  from verifications v
  left join profiles p on p.id = v.user_id
  where p_status = 'all' or v.status = p_status
  order by coalesce(v.submitted_at, v.decided_at) asc
  limit 200;
end $$;
grant execute on function public.admin_verifications(text) to authenticated;
