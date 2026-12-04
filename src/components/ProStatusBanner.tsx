import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { manageSubscriptions, purchasesEnabled } from '../lib/purchases';
import { colors, font, radius, spacing } from '../theme';
import type { ProStatus } from '../types';
import { Muted } from './ui';

const INFO: Record<ProStatus, { title: string; text: string; color: string }> = {
  draft: { title: 'Draft', text: 'Only you can see this page. Submit it for review when it is ready.', color: colors.textMuted },
  under_review: { title: 'Under review', text: 'Our team is reviewing your page. This usually takes less than 24 hours.', color: colors.warning },
  published: { title: 'Published', text: 'Your page is live and clients can send you requests.', color: colors.success },
};

export function ProStatusBanner({ status }: { status: ProStatus }) {
  const i = INFO[status];
  return (
    <View style={{ borderLeftWidth: 4, borderLeftColor: i.color, backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.lg }}>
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
      style={{ borderLeftWidth: 4, borderLeftColor: colors.danger, backgroundColor: '#FDECEC', borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.lg }}
    >
      <Text style={[font.label, { color: colors.danger }]}>{BILLING_ISSUE_EN}</Text>
      <Text style={[font.body, { color: colors.danger, writingDirection: 'rtl', textAlign: 'right', marginTop: 4 }]}>{BILLING_ISSUE_AR}</Text>
      {purchasesEnabled ? (
        <Pressable onPress={() => void manageSubscriptions()} style={{ marginTop: spacing.sm }}>
          <Text style={[font.label, { color: colors.primary }]}>Check payment method</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
