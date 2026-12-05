-- Section 9 "Protect pros' photos": an optional watermark on portfolio photos, chosen by the pro.
--  off: none; name: the page's name; snapspotter: "SnapSpotter".
-- Photos are already stored resized (1600 px and a 400 px thumbnail); originals are never uploaded.
alter table public.photographers add column watermark text not null default 'off' check (watermark in ('off', 'name', 'snapspotter'));
alter table public.studios add column watermark text not null default 'off' check (watermark in ('off', 'name', 'snapspotter'));
