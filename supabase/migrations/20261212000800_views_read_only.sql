-- Security fix (12 Dec 2026): the public views are read-only.
-- Simple views are auto-updatable and run as their owner, so a write through one skipped the
-- tables' Row Level Security (e.g. anyone with the public key could edit places via places_public).
-- Views also created later get no write grants by default (alter default privileges below covers tables
-- and views alike, so only revoke on the views here).
revoke insert, update, delete, truncate, references, trigger on
  public.contact_flags, public.places_public, public.review_stats, public.verified_users,
  public.featured_places, public.claimable_pages, public.pro_pages
from anon, authenticated, public;
