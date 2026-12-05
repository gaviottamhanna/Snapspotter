-- Section 9 "Smarter search for Lebanese names".
--  * search_aliases: other names admins add (the app also has a built-in list, src/lib/searchText.ts).
--  * search_places: fuzzy place search with pg_trgm. The app sends the words already evened out
--    (Arabic letters, accents, Arabizi) and each word's other spellings; places are evened out the same way here.

create extension if not exists pg_trgm with schema extensions;

create table public.search_aliases (
  id uuid primary key default gen_random_uuid(),
  alias text not null check (char_length(alias) between 1 and 80),
  alias_norm text not null unique check (char_length(alias_norm) between 1 and 80), -- as the app normalizes it
  target text not null check (char_length(target) between 1 and 80),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.search_aliases enable row level security;
create policy search_aliases_read on public.search_aliases for select using (true);
create policy search_aliases_admin_insert on public.search_aliases for insert with check (public.is_admin());
create policy search_aliases_admin_update on public.search_aliases for update using (public.is_admin()) with check (public.is_admin());
create policy search_aliases_admin_delete on public.search_aliases for delete using (public.is_admin());
grant select on public.search_aliases to anon, authenticated;
grant insert, update, delete on public.search_aliases to authenticated;

-- Same rules as normalize() in the app for text in the data: lowercase, no accents or Arabic marks,
-- أ/إ/آ/ٱ → ا, ة → ه, ى/ئ → ي, ؤ → و, punctuation → space.
create or replace function public.search_norm(t text)
returns text language sql immutable parallel safe set search_path = public as $$
  select trim(regexp_replace(
    translate(
      regexp_replace(lower(coalesce(t, '')), '[ً-ٰٟـ⁦-⁩‎‏؜]', '', 'g'),
      'أإآٱةىئؤàáâãäåèéêëìíîïòóôõöùúûüýÿçñ',
      'اااايهييوaaaaaaeeeeiiiiooooouuuuyycn'),
    '[^[:alnum:]]+', ' ', 'g'));
$$;

create or replace function public.place_search_text(p public.places)
returns text language sql immutable parallel safe set search_path = public as $$
  select public.search_norm(concat_ws(' ', p.name, p.name_ar, p.region, p.type, p.description, p.description_ar));
$$;

create index places_search_trgm on public.places using gin (public.place_search_text(places) extensions.gin_trgm_ops);

-- p_terms: [["batroon"], ["jbeil", "byblos"]] — every group must match with one of its spellings,
-- as a word (exact or close: word similarity ≥ 0.4) somewhere in the place's names, region, type or description.
create or replace function public.search_places(p_terms jsonb, p_limit int default 50)
returns table (place_id text, score real)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if jsonb_typeof(p_terms) <> 'array' or jsonb_array_length(p_terms) = 0 or jsonb_array_length(p_terms) > 8 then
    return;
  end if;
  return query
    with g as (
      select ord, array(select public.search_norm(x) from jsonb_array_elements_text(grp) x where length(trim(x)) > 0 limit 6) as alts
      from jsonb_array_elements(p_terms) with ordinality as e(grp, ord)
      where jsonb_typeof(grp) = 'array'
    ),
    hits as (
      select p.id, g.ord,
             max(case when public.place_search_text(p) like '%' || a || '%' then 1.0
                      else extensions.word_similarity(a, public.place_search_text(p)) end)::real as s
      from public.places p
      cross join g
      cross join lateral unnest(g.alts) a
      where p.status = 'live' and length(a) > 0
      group by p.id, g.ord
    )
    select h.id, avg(h.s)::real
    from hits h
    group by h.id
    having count(*) = (select count(*) from g) and min(h.s) >= 0.4
    order by 2 desc, h.id
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
grant execute on function public.search_places(jsonb, int) to anon, authenticated;
