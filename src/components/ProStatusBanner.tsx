import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { manageSubscriptions, purchasesEnabled } from '../lib/purchases';
import { colors, font, radius, spacing } from '../theme';
import type { ProStatus } from '../types';
import { Muted } from './ui';
import { language, t } from '../i18n';

const INFO: Record<ProStatus, { title: string; text: string; color: string }> = {
  draft: { title: t('c_ProStatusBanner.draft'), text: t('c_ProStatusBanner.only_you_can_see_this'), color: colors.textMuted },
  under_review: { title: t('c_ProStatusBanner.under_review'), text: t('c_ProStatusBanner.our_team_is_reviewing_your'), color: colors.warning },
  published: { title: t('c_ProStatusBanner.published'), text: t('c_ProStatusBanner.your_page_is_live_and'), color: colors.success },
};

export function ProStatusBanner({ status }: { status: ProStatus }) {
  const i = INFO[status];
  return (
    <View style={{ borderStartWidth: 4, borderStartColor: i.color, backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.lg }}>
      <Text style={[font.label, { color: i.color }]}>{i.title}</Text>
      <Muted>{i.text}</Muted>
    </View>
  );
}

export const BILLING_ISSUE_EN = 'Payment failed – top up your Whish / card balance to keep your page live.';
export const BILLING_ISSUE_AR = 'فشل الدفع – اشحن رصيد Whish أو بطاقتك لتبقى صفحتك ظاهرة.';

/**
 * Shown when a renewal fails. Whish Money Visa cards are prepaid, so a low balance is the
 * usual cause. The store keeps the plan active during its grace period while it retries.
 */
export function BillingIssueBanner({ visible }: { visible?: boolean }) {
  if (!visible) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ borderStartWidth: 4, borderStartColor: colors.danger, backgroundColor: '#FDECEC', borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.lg }}
    >
      <Text style={[font.label, { color: colors.danger }]}>{t('billing.issue')}</Text>
      {/* In English the Arabic line is shown too, since many Whish users read Arabic first. */}
      {language === 'en' ? (
        <Text style={[font.body, { color: colors.danger, writingDirection: 'rtl', textAlign: 'right', marginTop: 4 }]}>{BILLING_ISSUE_AR}</Text>
      ) : null}
      {purchasesEnabled ? (
        <Pressable onPress={() => void manageSubscriptions()} style={{ marginTop: spacing.sm }}>
          <Text style={[font.label, { color: colors.primary }]}>{t('c_ProStatusBanner.check_payment_method')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
