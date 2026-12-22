-- Owner (22 Dec 2026): stars for agencies and models too (photographers, film makers, studios and
-- influencers already have them). Same rule as the others: you rate a page after contacting it.
alter table public.reviews drop constraint if exists reviews_page_kind_check;
alter table public.reviews add constraint reviews_page_kind_check
  check (page_kind in ('photographer', 'studio', 'creator', 'place', 'agency', 'model'));

create or replace function public.page_owner(kind text, page_id text)
 returns uuid language sql stable security definer set search_path to 'public'
as $$
  select case kind
  when 'photographer' then (select owner_id from photographers where id = page_id)
  when 'studio' then (select owner_id from studios where id = page_id)
  when 'studio_rental' then (select owner_id from studios where id = page_id)
  when 'studio_session' then (select owner_id from studios where id = page_id)
  when 'creator' then (select owner_id from creators where id = page_id)
  when 'collaboration' then (select owner_id from creators where id = page_id)
  when 'place' then (select owner_id from places where id = page_id)
  when 'location' then (select owner_id from places where id = page_id)
  when 'agency' then (select owner_id from agencies where id::text = page_id)
  when 'model' then (select owner_id from models where id::text = page_id)
  end;
$$;

create or replace function public.can_review(p_kind text, p_id text)
 returns boolean language sql stable security definer set search_path to 'public'
as $$
  select auth.uid() is not null
    and public.is_active_user(auth.uid())
    and public.page_owner(p_kind, p_id) is distinct from auth.uid()
    and public.page_owner(p_kind, p_id) is not null
    and exists (select 1 from auth.users u where u.id = auth.uid()
                and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null))
    and (
      exists (select 1 from contact_events e where e.user_id = auth.uid() and e.page_kind = p_kind and e.page_id = p_id)
      or (p_kind = 'agency' and exists (select 1 from agency_contact_events e where e.user_id = auth.uid() and e.agency_id::text = p_id))
      or (p_kind = 'model' and exists (select 1 from model_contact_events e where e.user_id = auth.uid() and e.model_id::text = p_id))
    );
$$;
