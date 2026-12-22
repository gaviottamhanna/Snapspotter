import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Badge, Button, Card, Chip, Empty, Field, Muted, Row, Screen, Section, formatDate } from '../src/components/ui';
import { t } from '../src/i18n';
import { PLAN_PRICES, TIERS, type Tier } from '../src/lib/plans';
import * as remote from '../src/lib/remote';
import { useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

const MONTHS = [1, 3, 6, 12] as const;

/**
 * Admin → Plans (owner's rules, 9 Dec 2026). Until store payments are on, people pay outside
 * the app (Whish, OMT, cash) and an admin switches their plan, their $10 selling unlock or
 * their $5 listing posts on here.
 */
export default function AdminPlans() {
  const store = useStore();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['admin-plans'], queryFn: remote.adminPlans, enabled: store.isAdmin });
  const [open, setOpen] = useState<string | null>(null);
  const [tier, setTier] = useState<Tier>('starter');
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<{ userId: string; name: string | null; credits: number } | null | undefined>(undefined);
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['admin-plans'] });
    } catch (e) {
      Alert.alert(t('admin_featured.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const status = (r: remote.AdminPlanRow) =>
    r.plan === 'trial'
      ? t('admin_plans.free_until', { date: r.trialEnd ? formatDate(r.trialEnd) : '—' })
      : r.plan === 'paid'
        ? t('admin_plans.paid_until', { plan: t(`plans.tier_${r.tier ?? 'starter'}`), date: r.periodEnd ? formatDate(r.periodEnd) : '—' })
        : t('plans.no_plan');

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('admin_plans.intro')}</Muted>

      {(list.data ?? []).map((r) => {
        const key = `${r.pageKind}:${r.pageId}`;
        const isOpen = open === key;
        return (
          <Card key={key} style={{ marginBottom: spacing.md, gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={[font.h3, { flex: 1 }]}>{r.name}</Text>
              <Badge label={r.pageKind === 'photographer' ? t('pro_subscription.photographer_page') : r.pageKind === 'agency' ? t('plans_all.agency_title') : t('pro_subscription.studio_page')} color={colors.textMuted} />
            </Row>
            {r.ownerName ? <Muted>{r.ownerName}</Muted> : null}
            <Text style={font.body}>{status(r)}</Text>
            {r.store === 'manual' ? <Muted>{t('admin_plans.manual')}</Muted> : null}
            {r.plan === 'trial' ? <Muted>{r.sellingUnlocked ? t('plans.selling_unlocked') : t('admin_plans.selling_locked')}</Muted> : null}
            <Button small variant="secondary" title={isOpen ? t('admin_plans.close') : t('admin_plans.change')} onPress={() => setOpen(isOpen ? null : key)} />
            {isOpen ? (
              <>
                <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
                  {TIERS.map((x) => (
                    <Chip key={x} label={`${t(`plans.tier_${x}`)} $${PLAN_PRICES[r.pageKind][x]}`} selected={tier === x} onPress={() => setTier(x)} />
                  ))}
                </Row>
                <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
                  {MONTHS.map((m) => (
                    <Button key={m} small title={t('admin_plans.months', { count: m })} loading={busy === key + m} onPress={() => run(key + m, () => remote.adminSetPlan(r.pageKind, r.pageId, tier, m))} />
                  ))}
                </Row>
                {r.plan === 'paid' ? (
                  <Button small variant="secondary" title={t('admin_plans.end_plan')} loading={busy === key + 'end'} onPress={() => run(key + 'end', () => remote.adminSetPlan(r.pageKind, r.pageId, tier, 0))} />
                ) : null}
                {r.plan === 'trial' && r.pageKind !== 'agency' ? (
                  <Button
                    small
                    variant="secondary"
                    title={r.sellingUnlocked ? t('admin_plans.lock_selling') : t('admin_plans.unlock_selling')}
                    loading={busy === key + 'sell'}
                    onPress={() => run(key + 'sell', () => remote.adminSetSelling(r.pageKind as 'photographer' | 'studio', r.pageId, !r.sellingUnlocked))}
                  />
                ) : null}
              </>
            ) : null}
          </Card>
        );
      })}
      {list.data && !list.data.length ? <Muted>{t('admin_plans.none')}</Muted> : null}

      <Section title={t('admin_plans.listing_credits')}>
        <Muted style={{ marginBottom: spacing.sm }}>{t('admin_plans.listing_credits_text')}</Muted>
        <Field value={email} onChangeText={(v) => { setEmail(v); setFound(undefined); }} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" />
        <Button small variant="secondary" title={t('admin_plans.find')} disabled={!email.includes('@')} loading={busy === 'find'} onPress={() => run('find', async () => setFound(await remote.adminFindUser(email)))} />
        {found === null ? <Muted style={{ marginTop: spacing.sm }}>{t('admin_plans.not_found')}</Muted> : null}
        {found ? (
          <Card style={{ marginTop: spacing.sm, gap: 6 }}>
            <Text style={font.h3}>{found.name ?? email}</Text>
            <Muted>{t('plans.listing_credits_left', { count: found.credits })}</Muted>
            <Button
              small
              title={t('admin_plans.add_credit')}
              loading={busy === 'credit'}
              onPress={() => run('credit', async () => setFound({ ...found, credits: await remote.adminAddListingCredits(found.userId, 1) }))}
            />
          </Card>
        ) : null}
      </Section>
    </Screen>
  );
}
