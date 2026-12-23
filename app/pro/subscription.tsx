import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { BillingIssueBanner } from '../../src/components/ProStatusBanner';
import { PayOutside, useAskSnapSpotter } from '../../src/components/PayOutside';
import { Badge, Body, Button, Card, Chip, Empty, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import { config } from '../../src/lib/config';
import { FREE_MONTHS, PLAN_PRICES, type PlanKind, SELL_UNLOCK_PRICE, TIERS, planLimits, productId, tierSaleLimit, type Tier } from '../../src/lib/plans';
import * as IAP from '../../src/lib/purchases';
import { ProKind, backendEnabled, purchasesEnabled, useStore } from '../../src/store/AppStore';
import { colors, font, spacing, weight } from '../../src/theme';
import { t } from '../../src/i18n';

const Feature = ({ on, text }: { on: boolean; text: string }) => (
  <Row style={{ paddingVertical: 3 }}>
    <Ionicons name={on ? 'checkmark-circle' : 'close-circle-outline'} size={18} color={on ? colors.success : colors.textMuted} />
    <Body style={{ flex: 1, color: on ? colors.text : colors.textMuted }}>{text}</Body>
  </Row>
);

/**
 * Plans (owner's rules, 9 Dec 2026): 2 free months from joining, then a plan level per page.
 * With store payments on (SUBSCRIPTIONS_ENABLED and RevenueCat keys) people buy in the app;
 * before that they ask SnapSpotter and an admin switches the plan on (Admin → Plans).
 * Demo mode (no backend) switches plans on the phone so every screen can be tried.
 */
const storeSelling = purchasesEnabled && config.subscriptionsEnabled;

export default function Subscription() {
  const params = useLocalSearchParams<{ kind?: ProKind }>();
  const store = useStore();
  const available: ProKind[] = [store.photographer && 'photographer', store.studio && 'studio'].filter(Boolean) as ProKind[];
  const [kind, setKind] = useState<ProKind | undefined>(params.kind ?? available[0]);
  const [offers, setOffers] = useState<Record<string, IAP.Offer>>({});
  const [loadError, setLoadError] = useState<string>();
  const [busy, setBusy] = useState<string | null>(null);
  // Owner (12 Dec 2026): a studio can also look at the photographer plans (and the other way round).
  const [lookKind, setLookKind] = useState<ProKind | null>(null);
  const [extra, setExtra] = useState<number | null>(null);
  const otherPlans = useOtherPlans().filter((x) => x.tab !== t('plans_all.tab_free'));
  const { ask, canAsk } = useAskSnapSpotter();

  const loadProducts = () => {
    if (!storeSelling) return;
    setLoadError(undefined);
    const ids = [
      ...(['photographer', 'studio'] as const).flatMap((k) => [...TIERS.map((tier) => productId.plan(k, tier)), productId.sellUnlock(k)]),
      ...TIERS.map((tier) => productId.plan('filmmaker', tier)),
    ];
    IAP.getOffers(ids)
      .then(setOffers)
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
  };
  useEffect(loadProducts, []);

  const page = kind === 'photographer' ? store.photographer : kind === 'studio' ? store.studio : null;
  if (!kind || !page)
    return (
      <Empty
        icon="star-outline"
        title={t('pro_subscription.no_professional_page_yet')}
        text={t('pro_subscription.create_a_photographer_or_studio')}
        action={<Button title={t('pro_subscription.become_a_photographer')} onPress={() => router.replace('/pro/photographer')} />}
      />
    );

  const sub = page.subscription;
  const priceOf = (id: string, usd: number) => offers[id]?.priceString ?? `$${usd}`;

  const buy = async (id: string, onDemo: () => void) => {
    if (!backendEnabled) return onDemo();
    const offer = offers[id];
    // Store price not loaded (no Play install, offline...): ask SnapSpotter instead of a dead end.
    if (!offer) return canAsk ? ask(t('plans.what_plan', { kind: kind === 'photographer' ? t('pro_subscription.photographer_page') : t('pro_subscription.studio_page') })) : Alert.alert(t('pro_subscription.not_available'), t('pro_subscription.the_subscription_could_not_be'));
    setBusy(id);
    const res = await IAP.buy(offer);
    setBusy(null);
    if (res.ok) {
      store.applyEntitlements(res.entitlements);
      Alert.alert(t('pro_subscription.subscribed'), t('plans.thanks'));
    } else if (!res.cancelled) {
      Alert.alert(t('pro_subscription.payment_not_completed'), t('pro_subscription.using_a_whish_card_make', { again: res.error ?? t('pro_subscription.please_try_again') }));
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const e = await IAP.restore();
      if (e) {
        store.applyEntitlements(e);
        Alert.alert(t('pro_subscription.purchases_restored'), e[kind].active ? t('pro_subscription.your_subscription_is_active_on') : t('pro_subscription.no_active_subscription_was_found'));
      }
    } catch (err) {
      Alert.alert(t('pro_subscription.could_not_restore'), err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const planName = (tier?: Tier | 'house' | null) => t(`plans.tier_${tier ?? 'starter'}`);
  const planKind: ProKind = lookKind ?? kind;
  // Owner (16 Dec 2026): a film maker's photographer page pays the studio prices, with its own store products.
  const priceKind = (k: ProKind): PlanKind => (k === 'photographer' && store.photographer?.category === 'filmmaking' ? 'filmmaker' : k);
  const looking = planKind !== kind;
  const sellId = productId.sellUnlock(kind);

  return (
    <Screen edges={[]}>
      <BillingIssueBanner visible={store.billingIssue[kind]} />
      {available.length > 1 ? (
        <Row style={{ marginBottom: spacing.lg }}>
          {available.map((k) => (
            <Chip key={k} label={k === 'photographer' ? t('pro_subscription.photographer_page') : t('pro_subscription.studio_page')} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </Row>
      ) : null}

      <Card style={{ backgroundColor: colors.surface, borderWidth: 0 }}>
        <Muted>{t('pro_subscription.current_plan')}</Muted>
        {sub.plan === 'trial' ? (
          <>
            <Row>
              <Text style={font.h2}>{t('plans.free_months')}</Text>
              {sub.trialEnd ? <Badge label={t('pro_subscription.ends', { end: formatDate(sub.trialEnd) })} color={colors.goldText} /> : null}
            </Row>
            <Muted>{t('plans.free_months_text')}</Muted>
          </>
        ) : sub.plan === 'paid' ? (
          <>
            <Row>
              <Text style={font.h2}>{planName(sub.tier)}</Text>
              {sub.periodEnd ? <Badge label={t('plans.until', { date: formatDate(sub.periodEnd) })} color={colors.primary} /> : null}
            </Row>
            {sub.tier === 'house' ? <Muted>{t('plans.house_text')}</Muted> : sub.store === 'manual' ? <Muted>{t('plans.switched_on_by_us')}</Muted> : null}
          </>
        ) : (
          <>
            <Text style={font.h2}>{t('plans.no_plan')}</Text>
            <Muted>{t('plans.no_plan_text')}</Muted>
          </>
        )}
      </Card>

      {/* Owner (22 Dec 2026): all plans at the top, not at the bottom. */}

      {sub.plan === 'trial' ? (
        <Section title={t('plans.sell_in_free_months', { price: SELL_UNLOCK_PRICE })}>
          {sub.sellingUnlocked ? (
            <Feature on text={t('plans.selling_unlocked')} />
          ) : (
            <>
              <Body>{t('plans.sell_unlock_text', { price: SELL_UNLOCK_PRICE })}</Body>
              {storeSelling || !backendEnabled ? (
                <Button
                  title={busy === sellId ? t('pro_subscription.opening_store') : t('plans.unlock_selling', { price: priceOf(sellId, SELL_UNLOCK_PRICE) })}
                  icon="pricetag-outline"
                  style={{ marginTop: spacing.md }}
                  disabled={!!busy}
                  onPress={() => void buy(sellId, () => store.unlockSellingDemo(kind))}
                />
              ) : (
                <PayOutside what={t('plans.what_unlock', { price: SELL_UNLOCK_PRICE })} />
              )}
            </>
          )}
        </Section>
      ) : null}

      <Section title={t('plans.choose_plan')}>
        {/* Owner (23 Dec 2026): every plan type in one row of buttons. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
          {(['photographer', 'studio'] as const).map((k) => (
            <Chip
              key={k}
              label={k === 'photographer' ? (priceKind('photographer') === 'filmmaker' ? t('plans_all.filmmaker_title') : t('plans.photographer_plans')) : t('plans.studio_plans')}
              selected={extra === null && k === planKind}
              onPress={() => {
                setExtra(null);
                if (available.includes(k)) {
                  setKind(k);
                  setLookKind(null);
                } else setLookKind(k === kind ? null : k);
              }}
            />
          ))}
          {otherPlans.map((it, i) =>
            it.tab === t('plans_all.tab_filmmaker') && priceKind('photographer') === 'filmmaker' ? null : (
              <Chip key={it.tab} label={it.tab} selected={extra === i} onPress={() => setExtra(i)} />
            ),
          )}
        </ScrollView>
        {extra !== null && otherPlans[extra] ? (
          <OtherPlanCard it={otherPlans[extra]} />
        ) : (
        <>
        {looking ? (
          <Card style={{ marginBottom: spacing.md, backgroundColor: colors.surface, borderWidth: 0 }}>
            <Muted>{planKind === 'photographer' ? t('plans.need_photographer_page') : t('plans.need_studio_page')}</Muted>
            <Button
              title={planKind === 'photographer' ? t('pro_subscription.become_a_photographer') : t('plans.create_studio_page')}
              small
              variant="secondary"
              style={{ marginTop: spacing.sm }}
              onPress={() => router.push(planKind === 'photographer' ? '/pro/photographer' : '/pro/studio')}
            />
          </Card>
        ) : (
          <Muted style={{ marginBottom: spacing.md }}>{sub.plan === 'trial' ? t('plans.choose_after_free') : t('plans.choose_text')}</Muted>
        )}
        {TIERS.map((tier) => {
          const lim = planLimits(planKind, 'paid', tier);
          const id = productId.plan(priceKind(planKind), tier);
          const current = !looking && sub.plan === 'paid' && (sub.tier ?? 'starter') === tier;
          const onPaidPlan = !looking && sub.plan === 'paid' && sub.tier !== 'house';
          return (
            <Card key={tier} style={{ marginBottom: spacing.md, borderColor: current ? colors.primary : colors.border, borderWidth: current ? 2 : 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={font.h3}>{planName(tier)}</Text>
                <Text style={[font.h3, { color: colors.primary }]}>
                  {t('plans.per_month', { price: priceOf(id, PLAN_PRICES[priceKind(planKind)][tier]) })}
                </Text>
              </Row>
              <View style={{ marginTop: spacing.sm }}>
                <Feature on text={t('plans.photos', { count: lim.photos })} />
                <Feature on={lim.reels > 0} text={lim.reels > 0 ? t('plans.reels', { count: lim.reels }) : t('plans.no_reels')} />
                <Feature on text={tierSaleLimit(tier) == null ? t('plans.sell_unlimited') : t('plans.sell_up_to', { count: tierSaleLimit(tier)! })} />
                {planKind === 'photographer' ? <Feature on={lim.top} text={t('plans.top_of_search')} /> : null}
                <Feature on text={t('plans.full_stats_badge')} />
                {tier === 'premium' ? <Feature on text={t('plans.blue_tick')} /> : null}
              </View>
              {current ? (
                <Badge label={t('plans.your_plan')} color={colors.success} />
              ) : looking ? null : storeSelling || !backendEnabled ? (
                <Button
                  title={busy === id ? t('pro_subscription.opening_store') : onPaidPlan ? t('plans.switch_to', { plan: planName(tier) }) : t('plans.choose_this', { plan: planName(tier) })}
                  small
                  style={{ marginTop: spacing.sm }}
                  disabled={!!busy}
                  onPress={() => void buy(id, () => store.subscribe(kind, tier))}
                />
              ) : canAsk ? (
                // Store payments off: tapping a plan asks SnapSpotter on WhatsApp to switch it on.
                <Button
                  title={onPaidPlan ? t('plans.switch_to', { plan: planName(tier) }) : t('plans.choose_this', { plan: planName(tier) })}
                  icon="logo-whatsapp"
                  small
                  style={{ marginTop: spacing.sm }}
                  onPress={() =>
                    ask(
                      t('plans.what_tier', {
                        plan: planName(tier),
                        price: PLAN_PRICES[priceKind(kind)][tier],
                        kind: kind === 'photographer' ? t('pro_subscription.photographer_page') : t('pro_subscription.studio_page'),
                        name: kind === 'photographer' ? store.photographer?.displayName ?? '' : store.studio?.name ?? '',
                      }),
                    )
                  }
                />
              ) : null}
            </Card>
          );
        })}
        {!storeSelling && backendEnabled && !looking ? <PayOutside what={t('plans.what_plan', { kind: kind === 'photographer' ? t('pro_subscription.photographer_page') : t('pro_subscription.studio_page') })} /> : null}
        </>
        )}
      </Section>

      <Muted style={{ marginTop: spacing.md }}>{t('plans.basic_note', { count: planLimits(kind, 'basic').photos })}</Muted>


      {storeSelling ? (
        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          {loadError ? (
            <Card>
              <Muted>
                {t('pro_subscription.could_not_load_prices_from')} {loadError}
              </Muted>
              <Button title={t('pro_subscription.try_again')} small variant="secondary" style={{ marginTop: spacing.sm }} onPress={loadProducts} />
            </Card>
          ) : null}
          <Button title={busy === 'restore' ? t('pro_subscription.restoring') : t('pro_subscription.restore_purchases')} variant="secondary" disabled={!!busy} onPress={restore} />
          {sub.plan === 'paid' && sub.store !== 'manual' ? <Button title={t('pro_subscription.manage_subscription')} variant="ghost" onPress={() => void IAP.manageSubscriptions()} /> : null}
          <Card style={{ backgroundColor: colors.surface, borderWidth: 0 }}>
            <Text style={[font.label, { ...weight('700') }]}>{t('pro_subscription.paying_with_whish_money')}</Text>
            <Muted>{t('pro_subscription.add_your_whish_money_visa')}</Muted>
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

/**
 * Owner (22 Dec 2026, "msh lzm ybayno kel haw le hknehon"): every SnapSpotter plan on one screen, so a
 * page sees them all. Each one is bought where it applies (influencer page, Add a location).
 */
type OtherPlan = { tab: string; icon: React.ComponentProps<typeof Ionicons>['name']; title: string; price: string; lines: string[]; soon?: boolean; href?: string };

function useOtherPlans(): OtherPlan[] {
  const items: { tab: string; icon: React.ComponentProps<typeof Ionicons>['name']; title: string; price: string; lines: string[]; soon?: boolean; href?: string }[] = [
    {
      tab: t('plans_all.tab_free'),
      icon: 'gift-outline',
      title: t('plans_all.free_title', { count: FREE_MONTHS }),
      price: t('plans_all.free'),
      lines: [t('plans_all.free_l1'), t('plans_all.free_l2', { price: SELL_UNLOCK_PRICE })],
    },
    {
      tab: t('plans_all.tab_filmmaker'),
      icon: 'film-outline',
      title: t('plans_all.filmmaker_title'),
      price: t('plans_all.from_month', { price: PLAN_PRICES.studio.starter }),
      lines: [t('plans_all.same_as_studio', { a: PLAN_PRICES.studio.starter, b: PLAN_PRICES.studio.plus, c: PLAN_PRICES.studio.premium }), t('plans_all.filmmaker_l2')],
    },
    {
      tab: t('plans_all.tab_agency'),
      icon: 'briefcase-outline',
      title: t('plans_all.agency_title'),
      price: t('plans_all.from_month', { price: PLAN_PRICES.studio.starter }),
      lines: [t('plans_all.same_as_studio', { a: PLAN_PRICES.studio.starter, b: PLAN_PRICES.studio.plus, c: PLAN_PRICES.studio.premium }), t('plans_all.agency_l2')],
      href: '/pro/agency-plans',
    },
    {
      tab: t('plans_all.tab_creator'),
      icon: 'checkmark-circle-outline',
      title: t('plans_all.creator_title'),
      price: t('plans_all.per_month', { price: 10 }),
      lines: [t('plans_all.creator_l1'), t('plans_all.creator_l2')],
    },
    {
      tab: t('plans_all.tab_listing'),
      icon: 'home-outline',
      title: t('plans_all.listing_title'),
      price: t('plans_all.free'),
      lines: [t('plans_all.listing_l1'), t('plans_all.listing_l2')],
    },
  ];
  return items;
}

/** One plan type, shown when its button is picked (owner, 23 Dec 2026). */
function OtherPlanCard({ it }: { it: OtherPlan }) {
  return (
    <Card style={{ marginBottom: spacing.md }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Row style={{ flex: 1, gap: spacing.sm }}>
          <Ionicons name={it.icon} size={20} color={colors.primary} />
          <Text style={[font.h3, { flex: 1 }]}>{it.title}</Text>
        </Row>
        <Text style={[font.label, { color: colors.primary }]}>{it.price}</Text>
      </Row>
      <View style={{ marginTop: spacing.sm }}>
        {it.lines.map((l) => (
          <Feature key={l} on text={l} />
        ))}
      </View>
      {it.soon ? <Badge label={t('plans_all.soon')} color={colors.goldText} /> : null}
      {it.href ? <Button title={t('plans_all.see_plans')} small variant="secondary" style={{ marginTop: spacing.sm }} onPress={() => router.push(it.href as never)} /> : null}
    </Card>
  );
}
