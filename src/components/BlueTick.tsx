import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { t } from '../i18n';
import { config } from '../lib/config';
import * as IAP from '../lib/purchases';
import { purchasesEnabled, useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { Button, Muted, PremiumTick, formatDate } from './ui';

/** Store product of the influencer blue tick ($10 a month after the 3 free months). */
export const CREATOR_TICK_PRODUCT = 'snapspotter_creator_tick';
const storeSelling = purchasesEnabled && config.subscriptionsEnabled;

/** Owner (13 Dec 2026): the influencer's blue tick: free for 3 months, then $10/month; ticked pages are listed first. */
export function BlueTickCard() {
  const store = useStore();
  const c = store.creator;
  const [offer, setOffer] = useState<IAP.Offer | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!storeSelling) return;
    IAP.getOffers([CREATOR_TICK_PRODUCT]).then((o) => setOffer(o[CREATOR_TICK_PRODUCT] ?? null)).catch(() => null);
  }, []);
  if (!c) return null;

  const until = c?.tickUntil ?? 0;
  const active = until > Date.now();
  const paid = c?.tickSource === 'paid';

  const buy = async () => {
    if (!offer) return Alert.alert(t('blue_tick.title'), t('plans.store_soon'));
    setBusy(true);
    const r = await IAP.buy(offer);
    setBusy(false);
    if (r.ok) {
      Alert.alert(t('blue_tick.thanks'));
      setTimeout(() => void store.refresh(), 4000); // the store tells our server; then the tick shows
    } else if (!r.cancelled) Alert.alert(t('blue_tick.title'), r.error ?? t('plans.store_soon'));
  };

  return (
    <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.lg, gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <PremiumTick size={20} />
        <Text style={font.h3}>{t('blue_tick.title')}</Text>
      </View>
      <Muted>{t('blue_tick.why')}</Muted>
      {active ? (
        <Text style={font.label}>{t(paid ? 'blue_tick.active_paid' : 'blue_tick.active_free', { date: formatDate(until) })}</Text>
      ) : (
        <Text style={[font.label, { color: colors.danger }]}>{t('blue_tick.ended')}</Text>
      )}
      {!paid ? (
        <Button
          title={offer ? t('blue_tick.buy_price', { price: offer.priceString }) : t('blue_tick.buy')}
          small
          variant={active ? 'secondary' : 'primary'}
          loading={busy}
          onPress={buy}
          style={{ marginTop: spacing.sm }}
        />
      ) : null}
    </View>
  );
}
