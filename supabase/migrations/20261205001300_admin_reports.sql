-- Section 8: what the Admin → Reports tab reads.
--
-- admin_reports(status)      one row per reported item (several reports about the same thing are grouped),
--                            with a readable name, a preview of the reported text, the person responsible,
--                            their account status and how many reports they had in total (history).
-- admin_user_reports(user)   every report about one person, newest first (report history).
-- Acting on a report stays admin_moderate(report, action, days).

-- A readable name for reported content.
create or replace function public.report_target_label(p_kind text, p_id text)
returns text language plpgsql stable security definer set search_path = public as $$
declare r text;
begin
  case p_kind
    when 'photographer' then select name into r from photographers where id = p_id;
    when 'studio' then select name into r from studios where id = p_id;
    when 'creator' then select name into r from creators where id = p_id;
    when 'place' then select name into r from places where id = p_id;
    when 'review' then select left(text, 200) into r from reviews where id::text = p_id;
    when 'message' then select left(text, 200) into r from messages where id::text = p_id;
    when 'conversation' then select left(context, 200) into r from conversations where id::text = p_id;
    when 'photo' then select coalesce(page_id, '') into r from portfolio_photos where id::text = p_id;
    when 'user' then select full_name into r from profiles where id::text = p_id;
    else r := null;
  end case;
  return r;
end $$;
revoke execute on function public.report_target_label(text, text) from public, anon, authenticated;

-- Whether the content is hidden right now (by an admin or by the 3-report rule).
create or replace function public.report_target_hidden(p_kind text, p_id text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare r boolean;
begin
  case p_kind
    when 'photographer' then select hidden into r from photographers where id = p_id;
    when 'studio' then select hidden into r from studios where id = p_id;
    when 'creator' then select hidden into r from creators where id = p_id;
    when 'place' then select hidden into r from places where id = p_id;
    when 'review' then select hidden into r from reviews where id::text = p_id;
    when 'photo' then select hidden into r from portfolio_photos where id::text = p_id;
    else r := false;
  end case;
  return coalesce(r, false);
end $$;
revoke execute on function public.report_target_hidden(text, text) from public, anon, authenticated;

create or replace function public.admin_reports(p_status text default 'open')
returns table (
  report_id uuid,
  target_kind text,
  target_id text,
  target_label text,
  target_hidden boolean,
  target_user uuid,
  user_name text,
  account_status text,
  suspended_until timestamptz,
  report_count int,
  reasons text[],
  notes text[],
  first_at timestamptz,
  last_at timestamptz,
  user_report_count int,
  status text,
  action text
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  with g as (
    select r.target_kind, r.target_id,
      (array_agg(r.id order by r.created_at desc))[1] as report_id,
      (array_agg(r.target_user order by r.created_at desc) filter (where r.target_user is not null))[1] as target_user,
      count(*)::int as report_count,
      array_agg(distinct r.reason) as reasons,
      array_remove(array_agg(r.note order by r.created_at desc), null) as notes,
      min(r.created_at) as first_at,
      max(r.created_at) as last_at,
      (array_agg(r.status order by r.created_at desc))[1] as status,
      (array_agg(r.action order by r.created_at desc))[1] as action
    from reports r
    where p_status = 'all' or r.status = p_status
    group by r.target_kind, r.target_id
  )
  select g.report_id, g.target_kind, g.target_id,
    public.report_target_label(g.target_kind, g.target_id),
    public.report_target_hidden(g.target_kind, g.target_id),
    g.target_user, p.full_name, p.account_status, p.suspended_until,
    g.report_count, g.reasons, g.notes, g.first_at, g.last_at,
    (select count(*)::int from reports x where x.target_user = g.target_user),
    g.status, g.action
  from g
  left join profiles p on p.id = g.target_user
  order by g.report_count desc, g.last_at desc
  limit 300;
end $$;
grant execute on function public.admin_reports(text) to authenticated;

create or replace function public.admin_user_reports(p_user uuid)
returns table (
  report_id uuid, target_kind text, target_id text, target_label text,
  reason text, note text, status text, action text, created_at timestamptz, handled_at timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select r.id, r.target_kind, r.target_id, public.report_target_label(r.target_kind, r.target_id),
    r.reason, r.note, r.status, r.action, r.created_at, r.handled_at
  from reports r
  where r.target_user = p_user
  order by r.created_at desc
  limit 200;
end $$;
grant execute on function public.admin_user_reports(uuid) to authenticated;
