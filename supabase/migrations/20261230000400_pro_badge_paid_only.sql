-- Owner, 30 Dec 2026 (option 2): the 2 free months keep the Pro features (more photos and so on),
-- but the PRO badge, the featured spot and the top of lists are only for paid pages
-- (paying, or turned on by the owner in Admin → Plans and payments).
-- pro_pages is only used by the app to show the badge and order the lists.
create or replace view public.pro_pages as
 SELECT s.page_kind::text AS page_kind,
    s.page_id,
        CASE s.page_kind
            WHEN 'photographer'::page_kind THEN COALESCE(p.featured, true)
            ELSE COALESCE(st.featured, true)
        END AS featured,
    (plan_limits(s.page_kind, s.plan, s.tier)).top AS top,
    s.plan = 'paid'::plan AND (s.tier = ANY (ARRAY['premium'::text, 'house'::text])) AS premium
   FROM subscriptions s
     LEFT JOIN photographers p ON s.page_kind = 'photographer'::page_kind AND p.id = s.page_id
     LEFT JOIN studios st ON s.page_kind = 'studio'::page_kind AND st.id = s.page_id
  WHERE s.plan = 'paid'::plan;
alter view public.pro_pages set (security_barrier = true);
