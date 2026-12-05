-- Section 8: block from a page, a review, a message or a chat without the app knowing the
-- other person's account id, and the list of people I blocked (Account → Blocked people).

create or replace function public.block_content_owner(p_kind text, p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  u := public.content_owner(p_kind, p_id);
  if u is null then raise exception 'NO_OWNER'; end if;
  if u = auth.uid() then raise exception 'You cannot block yourself'; end if;
  insert into blocks (blocker, blocked) values (auth.uid(), u) on conflict do nothing;
end $$;
grant execute on function public.block_content_owner(text, text) to authenticated;

create or replace function public.my_blocks()
returns table (user_id uuid, name text, blocked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.blocked, coalesce(nullif(p.full_name, ''), '—'), b.created_at
  from blocks b left join profiles p on p.id = b.blocked
  where b.blocker = auth.uid()
  order by b.created_at desc;
$$;
grant execute on function public.my_blocks() to authenticated;
