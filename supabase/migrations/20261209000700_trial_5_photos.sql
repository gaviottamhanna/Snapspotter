-- Owner (9 Dec 2026): "free trial active، بس ... 5 photos بس، واذا بدهم يزيدوا اكتر من 5 صور ساعتها بيعمل subscription."
-- then: "5 photos 1 reel".
-- The free months now show 5 photos and 1 reel. More needs a paid plan. Without a plan after them: 5 photos, no reels.
-- The free months still give the Pro badge, the Featured spot and full statistics.
create or replace function public.plan_limits(kind public.page_kind, p_plan public.plan, p_tier text)
returns table (photos int, reels int, top boolean) language sql immutable as $$
  select
    case
      when p_plan in ('trial', 'basic') then 5
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 50 when 'plus' then 30 else 15 end
      else case coalesce(p_tier, 'starter') when 'premium' then 60 when 'plus' then 25 else 15 end
    end,
    case
      when p_plan = 'trial' then 1
      when p_plan = 'basic' then 0
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 10 when 'plus' then 3 else 0 end
      else case coalesce(p_tier, 'starter') when 'premium' then 15 when 'plus' then 5 else 1 end
    end,
    p_plan = 'paid' and kind = 'photographer' and coalesce(p_tier, '') = 'premium';
$$;

-- Pages already in their free months keep their first 5 photos shown; the rest become drafts (nothing is deleted).
select public.enforce_limits(page_kind, page_id) from public.subscriptions where plan = 'trial';
