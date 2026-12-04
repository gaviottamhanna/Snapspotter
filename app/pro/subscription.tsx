import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { BillingIssueBanner } from '../../src/components/ProStatusBanner';
import { Badge, Body, Button, Card, Chip, Empty, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import * as IAP from '../../src/lib/purchases';
import {
  BASIC_PHOTO_LIMIT,
  PAID_PHOTO_LIMIT,
  PRICE_PHOTOGRAPHER,
  PRICE_STUDIO,
  ProKind,
  TRIAL_DAYS,
  purchasesEnabled,
  useStore,
} from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

const Feature = ({ on, text }: { on: boolean; text: string }) => (
  <Row style={{ paddingVertical: 4 }}>
    <Ionicons name={on ? 'checkmark-circle' : 'close-circle-outline'} size={18} color={on ? colors.success : colors.textMuted} />
    <Body style={{ flex: 1, color: on ? colors.text : colors.textMuted }}>{text}</Body>
  </Row>
);

type Pkg = Awaited<ReturnType<typeof IAP.getPackages>>[ProKind];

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
        title="No professional page yet"
        text="Create a photographer or studio page to see plans."
        action={<Button title="Become a Photographer" onPress={() => router.replace('/pro/photographer')} />}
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
    if (trial && !isPublished) return Alert.alert('Publish first', 'Your page must be published before starting the trial.');
    if (!purchasesEnabled) {
      // Demo / web preview: no store. The trial still goes through the server's rules.
      if (trial) {
        const res = await store.startTrial(kind);
        return res.ok ? Alert.alert('Trial started', `Enjoy 2 months of paid features until ${formatDate(end)}.`) : Alert.alert('Trial not started', res.error);
      }
      return Alert.alert('Subscribe', `Subscribe for ${fallbackPrice}/month?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Subscribe', onPress: () => store.subscribe(kind) },
      ]);
    }
    if (!pkg) return Alert.alert('Not available', 'The subscription could not be loaded from the store. Check your connection and try again.');
    setBusy('buy');
    const res = await IAP.buy(pkg as Parameters<typeof IAP.buy>[0]);
    setBusy(null);
    if (res.ok) {
      store.applyEntitlements(res.entitlements);
      Alert.alert(trial ? 'Trial started' : 'Subscribed', trial ? 'Enjoy 2 months of paid features.' : 'Thank you! Your page now has all paid features.');
    } else if (!res.cancelled) {
      Alert.alert('Payment not completed', `${res.error ?? 'Please try again.'}\n\nUsing a Whish card? Make sure it has enough balance.`);
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const e = await IAP.restore();
      if (e) {
        store.applyEntitlements(e);
        Alert.alert('Purchases restored', e[kind].active ? 'Your subscription is active on this page.' : 'No active subscription was found for this Apple ID / Google account.');
      }
    } catch (err) {
      Alert.alert('Could not restore', err instanceof Error ? err.message : String(err));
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
            <Chip key={k} label={k === 'photographer' ? 'Photographer page' : 'Studio page'} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </Row>
      ) : null}

      <Card style={{ backgroundColor: colors.surface, borderWidth: 0 }}>
        <Muted>Current plan</Muted>
        <Row>
          <Text style={font.h2}>{sub.plan === 'basic' ? 'Basic' : sub.plan === 'trial' ? 'Free trial' : 'Paid plan'}</Text>
          {sub.plan === 'trial' ? <Badge label={`Ends ${formatDate(end)}`} color={colors.goldText} /> : null}
        </Row>
        {sub.plan === 'trial' ? <Muted>Started {formatDate(start)}. Inquiries during trial: {page.inquiriesDuringTrial}</Muted> : null}
      </Card>

      <Section title="Basic — free">
        <Card>
          <Feature on text="Public professional page" />
          <Feature on text={`Up to ${BASIC_PHOTO_LIMIT} published photos`} />
          <Feature on text="Receive inquiries and WhatsApp contacts" />
          <Feature on={false} text="Publish more photos" />
        </Card>
      </Section>

      <Section title={`Paid — ${priceText}/month`}>
        <Card style={{ borderColor: colors.primary, borderWidth: 2 }}>
          <Feature on text="Everything in Basic" />
          <Feature on text={`Up to ${PAID_PHOTO_LIMIT} published photos`} />
          <Feature on text="More visibility in Explore and on the Map" />
          <Feature on text="Find and invite Creators" />
        </Card>
      </Section>

      {canTrial ? (
        <Section title="2-month free trial">
          <Body>
            Try the paid features free for 2 months. If you start today, your trial runs from{' '}
            <Text style={{ fontWeight: '700' }}>{formatDate(start)}</Text> to <Text style={{ fontWeight: '700' }}>{formatDate(end)}</Text>
            {purchasesEnabled ? `, then ${priceText}/month unless you cancel at least 24 hours before it ends.` : '.'}
          </Body>
          <Muted style={{ marginTop: spacing.sm }}>
            One trial per professional page. If you don't subscribe after the trial, your page stays visible with your first 5 photos; the rest stay
            saved as drafts.
          </Muted>
          <Button title={busy === 'buy' ? 'Opening store…' : 'Start free trial'} style={{ marginTop: spacing.lg }} disabled={!isPublished || !!busy} onPress={() => purchase(true)} />
          {!isPublished ? <Muted style={{ marginTop: spacing.sm }}>Your page must be published before starting the trial, so it counts while clients can see you.</Muted> : null}
        </Section>
      ) : null}

      {sub.plan === 'basic' && !canTrial ? (
        <Button
          title={busy === 'buy' ? 'Opening store…' : `Subscribe — ${priceText}/month`}
          style={{ marginTop: spacing.xl }}
          disabled={!!busy}
          onPress={() => purchase(false)}
        />
      ) : null}
      {sub.plan === 'paid' ? <Muted style={{ marginTop: spacing.xl, textAlign: 'center' }}>You're subscribed. Thank you!</Muted> : null}

      {purchasesEnabled ? (
        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          {loadError ? (
            <Card>
              <Muted>Could not load prices from the store: {loadError}</Muted>
              <Button title="Try again" small variant="secondary" style={{ marginTop: spacing.sm }} onPress={loadProducts} />
            </Card>
          ) : null}
          <Button title={busy === 'restore' ? 'Restoring…' : 'Restore purchases'} variant="secondary" disabled={!!busy} onPress={restore} />
          {sub.plan !== 'basic' ? <Button title="Manage subscription" variant="ghost" onPress={() => void IAP.manageSubscriptions()} /> : null}
        </View>
      ) : null}

      <Card style={{ marginTop: spacing.xl, backgroundColor: colors.surface, borderWidth: 0 }}>
        <Text style={font.label}>Paying with Whish Money</Text>
        <Muted>
          Add your Whish Money Visa card to your Apple ID (Settings → your name → Payment) or Google Play (Payment methods), then subscribe here. Whish cards
          are prepaid: keep enough balance for the monthly renewal.
        </Muted>
        <Muted style={{ writingDirection: 'rtl', textAlign: 'right', marginTop: spacing.sm }}>
          أضف بطاقة Whish Money Visa إلى Apple ID أو Google Play ثم اشترك من هنا. البطاقة مسبقة الدفع، فخلّي فيها رصيد كافي للتجديد الشهري.
        </Muted>
      </Card>

      {__DEV__ && !purchasesEnabled && sub.plan === 'trial' ? (
        <View style={{ marginTop: spacing.xl }}>
          <Button title="[Dev] Simulate trial ending" variant="ghost" onPress={() => store.expireTrial(kind)} />
        </View>
      ) : null}
    </Screen>
  );
}
