import { config } from '../../src/lib/config';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { BillingIssueBanner } from '../../src/components/ProStatusBanner';
import { Badge, Body, Button, Card, Chip, Empty, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import * as IAP from '../../src/lib/purchases';
import {
  BASIC_PHOTO_LIMIT,
  PRICE_PHOTOGRAPHER,
  PRICE_STUDIO,
  ProKind,
  TRIAL_DAYS,
  backendEnabled,
  purchasesEnabled,
  useStore,
} from '../../src/store/AppStore';
import { colors, font, spacing, weight } from '../../src/theme';
import { language, t } from '../../src/i18n';

const Feature = ({ on, text }: { on: boolean; text: string }) => (
  <Row style={{ paddingVertical: 4 }}>
    <Ionicons name={on ? 'checkmark-circle' : 'close-circle-outline'} size={18} color={on ? colors.success : colors.textMuted} />
    <Body style={{ flex: 1, color: on ? colors.text : colors.textMuted }}>{text}</Body>
  </Row>
);

type Pkg = Awaited<ReturnType<typeof IAP.getPackages>>[ProKind];

/**
 * Store sales are on only with SUBSCRIPTIONS_ENABLED=true (src/lib/config.ts). Until then a live
 * app shows Basic and the free trial only; demo mode (no backend) keeps showing everything.
 */
const selling = config.subscriptionsEnabled || !backendEnabled;

export default function Subscription() {
  const params = useLocalSearchParams<{ kind?: ProKind }>();
  const store = useStore();
  const available: ProKind[] = [store.photographer && 'photographer', store.studio && 'studio'].filter(Boolean) as ProKind[];
  const [kind, setKind] = useState<ProKind | undefined>(params.kind ?? available[0]);
  const [packages, setPackages] = useState<Partial<Record<ProKind, Pkg>>>({});
  const [loadError, setLoadError] = useState<string>();
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);

  const loadProducts = () => {
    if (!purchasesEnabled) return;
    setLoadError(undefined);
    IAP.getPackages()
      .then(setPackages)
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

  const pkg = packages[kind];
  const fallbackPrice = `$${kind === 'photographer' ? PRICE_PHOTOGRAPHER : PRICE_STUDIO}`;
  // The store's own price string is shown in the user's currency, as Apple and Google require.
  const priceText = pkg?.product.priceString ?? fallbackPrice;
  const sub = page.subscription;
  const start = sub.trialStart ?? Date.now();
  const end = sub.trialEnd ?? Date.now() + TRIAL_DAYS * 86400000;
  const isPublished = page.status === 'published';
  const canTrial = sub.plan === 'basic' && !sub.trialUsed;

  const purchase = async (trial: boolean) => {
    if (trial && !isPublished) return Alert.alert(t('pro_subscription.publish_first'), t('pro_subscription.your_page_must_be_published'));
    if (!purchasesEnabled) {
      // Demo / web preview: no store. The trial still goes through the server's rules.
      if (trial) {
        const res = await store.startTrial(kind);
        return res.ok ? Alert.alert(t('pro_subscription.trial_started'), t('pro_subscription.enjoy_2_months_of_paid', { end: formatDate(end) })) : Alert.alert(t('pro_subscription.trial_not_started'), res.error);
      }
      return Alert.alert(t('pro_subscription.subscribe'), t('pro_subscription.subscribe_for_month', { fallbackPrice: fallbackPrice }), [
        { text: t('pro_subscription.cancel'), style: 'cancel' },
        { text: t('pro_subscription.subscribe'), onPress: () => store.subscribe(kind) },
      ]);
    }
    if (!pkg) return Alert.alert(t('pro_subscription.not_available'), t('pro_subscription.the_subscription_could_not_be'));
    setBusy('buy');
    const res = await IAP.buy(pkg as Parameters<typeof IAP.buy>[0]);
    setBusy(null);
    if (res.ok) {
      store.applyEntitlements(res.entitlements);
      Alert.alert(trial ? t('pro_subscription.trial_started') : t('pro_subscription.subscribed'), trial ? t('pro_subscription.enjoy_2_months_of_paid_2') : t('pro_subscription.thank_you_your_page_now'));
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
        <Row>
          <Text style={font.h2}>{sub.plan === 'basic' ? t('pro_subscription.basic') : sub.plan === 'trial' ? t('pro_subscription.free_trial') : t('pro_subscription.paid_plan')}</Text>
          {sub.plan === 'trial' ? <Badge label={t('pro_subscription.ends', { end: formatDate(end) })} color={colors.goldText} /> : null}
        </Row>
        {sub.plan === 'trial' ? <Muted>{t('pro_subscription.started')}{' '}{formatDate(start)}{t('pro_subscription.inquiries_during_trial')}{' '}{page.inquiriesDuringTrial}</Muted> : null}
      </Card>

      <Section title={t('pro_subscription.basic_free')}>
        <Card>
          <Feature on text={t('pro_subscription.public_professional_page')} />
          <Feature on text={t('pro_subscription.up_to_published_photos', { bASIC_PHOTO_LIMIT: BASIC_PHOTO_LIMIT })} />
          <Feature on text={t('pro_subscription.receive_inquiries_and_whatsapp_contacts')} />
          <Feature on text={t('pro_subscription.basic_stats')} />
          <Feature on={false} text={t('pro_subscription.publish_more_photos')} />
        </Card>
      </Section>

      <Section title={selling ? t('pro_subscription.paid_month', { priceText: priceText }) : t('pro_subscription.pro_features')}>
        <Card style={{ borderColor: colors.primary, borderWidth: 2 }}>
          <Feature on text={t('pro_subscription.everything_in_basic')} />
          <Feature on text={t('pro_subscription.unlimited_photos')} />
          <Feature on text={t('pro_subscription.ranks_higher')} />
          <Feature on text={t('pro_subscription.featured_spot')} />
          <Feature on text={t('pro_subscription.full_stats')} />
          <Feature on text={t('pro_subscription.pro_badge')} />
          <Feature on text={t('pro_subscription.find_and_invite_creators')} />
          {!selling ? <Muted style={{ marginTop: spacing.sm }}>{t('pro_subscription.paid_plans_soon')}</Muted> : null}
        </Card>
      </Section>

      {canTrial ? (
        <Section title={t('pro_subscription.2_month_free_trial')}>
          <Body>
            {t('pro_subscription.try_the_paid_features_free')}{' '}
            <Text style={{ ...weight('700') }}>{formatDate(start)}</Text>{t('pro_subscription.to')}<Text style={{ ...weight('700') }}>{formatDate(end)}</Text>
            {purchasesEnabled ? t('pro_subscription.then_month_unless_you_cancel', { priceText: priceText }) : '.'}
          </Body>
          <Muted style={{ marginTop: spacing.sm }}>
            {t('pro_subscription.one_trial_per_professional_page')}</Muted>
          <Button title={busy === 'buy' ? t('pro_subscription.opening_store') : t('pro_subscription.start_free_trial')} style={{ marginTop: spacing.lg }} disabled={!isPublished || !!busy} onPress={() => purchase(true)} />
          {!isPublished ? <Muted style={{ marginTop: spacing.sm }}>{t('pro_subscription.your_page_must_be_published_2')}</Muted> : null}
        </Section>
      ) : null}

      {selling && sub.plan === 'basic' && !canTrial ? (
        <Button
          title={busy === 'buy' ? t('pro_subscription.opening_store') : t('pro_subscription.subscribe_month', { priceText: priceText })}
          style={{ marginTop: spacing.xl }}
          disabled={!!busy}
          onPress={() => purchase(false)}
        />
      ) : null}
      {sub.plan === 'paid' ? <Muted style={{ marginTop: spacing.xl, textAlign: 'center' }}>{t('pro_subscription.you_re_subscribed_thank_you')}</Muted> : null}

      {purchasesEnabled ? (
        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          {loadError ? (
            <Card>
              <Muted>{t('pro_subscription.could_not_load_prices_from')}{' '}{loadError}</Muted>
              <Button title={t('pro_subscription.try_again')} small variant="secondary" style={{ marginTop: spacing.sm }} onPress={loadProducts} />
            </Card>
          ) : null}
          <Button title={busy === 'restore' ? t('pro_subscription.restoring') : t('pro_subscription.restore_purchases')} variant="secondary" disabled={!!busy} onPress={restore} />
          {sub.plan !== 'basic' ? <Button title={t('pro_subscription.manage_subscription')} variant="ghost" onPress={() => void IAP.manageSubscriptions()} /> : null}
        </View>
      ) : null}

      {selling ? (
      <Card style={{ marginTop: spacing.xl, backgroundColor: colors.surface, borderWidth: 0 }}>
        <Text style={font.label}>{t('pro_subscription.paying_with_whish_money')}</Text>
        <Muted>
          {t('pro_subscription.add_your_whish_money_visa')}</Muted>
        {/* The Arabic note is shown under the English one for Arabic readers using the app in English. */}
        {language === 'en' ? (
          <Muted style={{ writingDirection: 'rtl', textAlign: 'right', marginTop: spacing.sm }}>{t('pro_subscription.whish_money_visa_apple_id')}</Muted>
        ) : null}
      </Card>
      ) : null}

      {__DEV__ && !purchasesEnabled && sub.plan === 'trial' ? (
        <View style={{ marginTop: spacing.xl }}>
          <Button title={t('pro_subscription.dev_simulate_trial_ending')} variant="ghost" onPress={() => store.expireTrial(kind)} />
        </View>
      ) : null}
    </Screen>
  );
}
