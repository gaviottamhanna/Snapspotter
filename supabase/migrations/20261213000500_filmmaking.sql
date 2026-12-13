-- Owner (13 Dec 2026): Film making is its own section (Photographers | Studios | Film making | Influencers),
-- not a type of photo shoot. A film maker's page is like a photographer's page plus video links
-- (YouTube / Instagram / Vimeo / TikTok). Short video uploads come with the next native build.
alter table public.photographers
  add column if not exists category text not null default 'photography' check (category in ('photography', 'filmmaking')),
  add column if not exists video_links text[] not null default '{}'
    check (cardinality(video_links) <= 6 and array_to_string(video_links, ' ') !~ '(^| )(?!https://)\S');
-- "Film making" is no longer a type of shoot.
update public.photographers set specialties = array_remove(specialties, 'Film making') where 'Film making' = any(specialties);
