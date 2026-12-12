import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Linking, View } from 'react-native';
import { t } from '../i18n';
import { openWhatsApp } from '../lib/contact';
import * as remote from '../lib/remote';
import { supportContacts } from '../lib/support';
import { backendEnabled } from '../lib/supabase';
import { colors, spacing } from '../theme';
import { WHATSAPP_GREEN } from './contact';
import { Button, Card, Muted } from './ui';

/**
 * Until store payments are switched on (SUBSCRIPTIONS_ENABLED + RevenueCat keys), people ask
 * SnapSpotter to switch a plan on; an admin does it in Admin → Plans after payment.
 * Never shown once store payments are on: the stores do not allow pointing to other payment
 * methods for digital plans.
 */
/** Opens a message to SnapSpotter asking for `what` (WhatsApp, else email). Owner (12 Dec 2026): tap a plan to switch. */
export function useAskSnapSpotter() {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: remote.fetchSettings, enabled: backendEnabled, staleTime: 6 * 60 * 60_000 });
  const { email, whatsapp } = supportContacts(data?.support);
  // Store review (12 Dec 2026): Apple and Google refuse apps that send people to pay for digital plans
  // outside the store (Whish, OMT, cash, WhatsApp). So the app never offers it; admins can still switch
  // plans on in Admin → Plans for deals made outside the app.
  const allowed = OUTSIDE_PAYMENTS_IN_APP;
  const ask = (what: string) => {
    const text = t('plans.request_message', { what });
    if (whatsapp) return void openWhatsApp(whatsapp, text);
    if (email) return void Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('SnapSpotter')}&body=${encodeURIComponent(text)}`);
  };
  return { ask, canAsk: allowed && !!(whatsapp || email) };
}

/** Off: the stores do not allow pointing to other payment methods for digital plans. */
const OUTSIDE_PAYMENTS_IN_APP = false;

export function PayOutside({ what }: { what: string }) {
  if (!OUTSIDE_PAYMENTS_IN_APP) {
    return (
      <Card style={{ marginTop: spacing.md, backgroundColor: colors.surface, borderWidth: 0 }}>
        <Muted>{t('plans.store_soon')}</Muted>
      </Card>
    );
  }
  return <PayOutsideContact what={what} />;
}

function PayOutsideContact({ what }: { what: string }) {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: remote.fetchSettings, enabled: backendEnabled, staleTime: 6 * 60 * 60_000 });
  const { email, whatsapp } = supportContacts(data?.support);
  const text = t('plans.request_message', { what });
  return (
    <Card style={{ marginTop: spacing.md, backgroundColor: colors.surface, borderWidth: 0 }}>
      <Muted>{t('plans.pay_soon')}</Muted>
      <View style={{ marginTop: spacing.sm }}>
        {whatsapp ? (
          <Button title={t('plans.ask_whatsapp')} icon="logo-whatsapp" style={{ backgroundColor: WHATSAPP_GREEN }} onPress={() => void openWhatsApp(whatsapp, text)} />
        ) : email ? (
          <Button
            title={t('plans.ask_email')}
            icon="mail-outline"
            variant="secondary"
            onPress={() => void Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('SnapSpotter')}&body=${encodeURIComponent(text)}`)}
          />
        ) : null}
      </View>
    </Card>
  );
}
