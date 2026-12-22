import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { PayOutside } from '../../src/components/PayOutside';
import { Badge, Body, Button, Card, Empty, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { myAgency } from '../../src/lib/agencies';
import { config } from '../../src/lib/config';
import { FREE_MONTHS, PLAN_PRICES, TIERS, agencyPhotoLimit, productId, type Tier } from '../../src/lib/plans';
import * as IAP from '../../src/lib/purchases';
import { sb } from '../../src/lib/supabase';
import { backendEnabled, purchasesEnabled } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

/**
 * Agency plans (owner, 16 Dec 2026; switched on 22 Dec "Let's do them"): studio prices, 2 free months,
 * Premium = no limits + blue tick + top of the Agencies list. Bought in the store; the revenuecat-webhook
 * updates the agency's subscription row, which this screen reads again after a purchase.
 */
type SubRow = { plan: 'trial' | 'paid' | 'basic'; tier: Tier | 'house' | null; trial_end: string | null; current_period_end: string | null; store: string | null };

const storeSelling = purchasesEnabled && config.subscriptionsEnabled;

const Feature = ({ on, text }: { on: boolean; text: string }) => (
  <Row style={{ paddingVertical: 3 }}>
    <Ionicons name={on ? 'checkmark-circle' : 'close-circle-outline'} size={18} color={on ? colors.success : colors.textMuted} />
    <Body style={{ flex: 1, color: on ? colors.text : colors.textMuted }}>{text}</Body>
  </Row>
);

export default function AgencyPlans() {
  const qc = useQueryClient();
  const agency = useQuery({ queryKey: ['my-agency'], queryFn: myAgency, enabled: backendEnabled });
  const sub = useQuery({
    queryKey: ['agency-sub', agency.data?.id],
    enabled: !!agency.data?.id,
    queryFn: async () => {
      const { data, error } = await sb()
        .from('subscriptions')
        .select('plan,tier,trial_end,current_period_end,store')
        .eq('page_kind', 'agency')
        .eq('page_id', agency.data!.id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data as SubRow | null;
    },
  });
  const [offers, setOffers] = useState<Record<string, IAP.Offer>>({});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    if (!storeSelling) return;
    IAP.getOffers(TIERS.map((tier) => productId.plan('agency', tier)))
      .then(setOffers)
      .catch(() => undefined);
  }, []);

  if (agency.isLoading) return <Empty icon="hourglass-outline" title={t('admin.loading')} />;
  if (!agency.data)
    return (
      <Empty
        icon="briefcase-outline"
        title={t('plans_all.agency_title')}
        text={t('plans_all.agency_need_page')}
        action={<Button title={t('plans_all.create_agency')} onPress={() => router.replace('/pro/agency')} />}
      />
    );

  const s = sub.data;
  const planName = (tier?: Tier | 'house' | null) => t(`plans.tier_${tier && tier !== 'house' ? tier : 'premium'}`);
  const buy = async (tier: Tier) => {
    const id = productId.plan('agency', tier);
    const offer = offers[id];
    if (!offer) return Alert.alert(t('pro_subscription.not_available'), t('plans.store_soon'));
    setBusy(id);
    const res = await IAP.buy(offer);
    setBusy(null);
    if (res.ok) {
      Alert.alert(t('pro_subscription.subscribed'), t('plans.thanks'));
      // The store tells our server; read the plan again a little later.
      setTimeout(() => void qc.invalidateQueries({ queryKey: ['agency-sub'] }), 4000);
      setTimeout(() => void qc.invalidateQueries({ queryKey: ['agency-sub'] }), 15000);
    } else if (!res.cancelled) {
      Alert.alert(t('pro_subscription.payment_not_completed'), res.error ?? t('pro_subscription.please_try_again'));
    }
  };

  return (
    <Screen edges={[]}>
      <Card style={{ backgroundColor: colors.surface, borderWidth: 0 }}>
        <Muted>{t('plans_all.current_plan')}</Muted>
        <Text style={font.h2}>
          {!s ? '…' : s.plan === 'paid' ? planName(s.tier) : s.plan === 'trial' ? t('plans_all.free_title', { count: FREE_MONTHS }) : t('plans_all.basic')}
        </Text>
        {s?.plan === 'trial' && s.trial_end ? <Muted>{t('plans_all.until', { date: formatDate(Date.parse(s.trial_end)) })}</Muted> : null}
        {s?.plan === 'paid' && s.current_period_end ? <Muted>{t('plans_all.until', { date: formatDate(Date.parse(s.current_period_end)) })}</Muted> : null}
      </Card>

      <Section title={t('plans.choose_plan')}>
        <Muted style={{ marginBottom: spacing.md }}>{t('plans_all.agency_intro')}</Muted>
        {TIERS.map((tier) => {
          const id = productId.plan('agency', tier);
          const current = s?.plan === 'paid' && (s.tier ?? 'starter') === tier;
          const photos = agencyPhotoLimit('paid', tier);
          return (
            <Card key={tier} style={{ marginBottom: spacing.md, borderColor: current ? colors.primary : colors.border, borderWidth: current ? 2 : 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={font.h3}>{planName(tier)}</Text>
                <Text style={[font.h3, { color: colors.primary }]}>{t('plans.per_month', { price: offers[id]?.priceString ?? `$${PLAN_PRICES.agency[tier]}` })}</Text>
              </Row>
              <View style={{ marginTop: spacing.sm }}>
                <Feature on text={photos >= 1000 ? t('plans_all.unlimited_photos') : t('plans.photos', { count: photos })} />
                <Feature on text={t('plans_all.agency_packages')} />
                <Feature on={tier === 'premium'} text={t('plans.blue_tick')} />
                <Feature on={tier === 'premium'} text={t('plans_all.agency_top')} />
              </View>
              {current ? (
                <Badge label={t('plans.your_plan')} color={colors.success} />
              ) : storeSelling ? (
                <Button
                  title={busy === id ? t('pro_subscription.opening_store') : t('plans.choose_this', { plan: planName(tier) })}
                  small
                  style={{ marginTop: spacing.sm }}
                  disabled={!!busy}
                  onPress={() => void buy(tier)}
                />
              ) : null}
            </Card>
          );
        })}
        {!storeSelling ? <PayOutside what={t('plans_all.agency_title')} /> : null}
      </Section>
      <Muted style={{ marginTop: spacing.md }}>{t('plans_all.agency_basic_note')}</Muted>
    </Screen>
  );
}
