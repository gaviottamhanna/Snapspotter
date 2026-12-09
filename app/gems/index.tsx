import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Pressable, Share, Text, View } from 'react-native';
import { Badge, Button, Card, Chip, Empty, Muted, Row, Screen, Section, formatDate } from '../../src/components/ui';
import { t } from '../../src/i18n';
import {
  GEM_POINTS, REDEEM_TIERS, gemErrorKey, myCodes, myGems, myPoints, redeem, withdrawGem, type AppliesTo, type Gem,
} from '../../src/lib/gems';
import { backendEnabled } from '../../src/lib/supabase';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

const STATUS_COLOR = { pending: colors.warning, approved: colors.success, rejected: colors.danger } as const;

/** Hidden Gems: my points, my discount codes and the places I sent. */
export default function HiddenGems() {
  const store = useStore();
  const qc = useQueryClient();
  const live = backendEnabled && !!store.authUid;
  const points = useQuery({ queryKey: ['gem-points'], queryFn: myPoints, enabled: live });
  const codes = useQuery({ queryKey: ['gem-codes'], queryFn: myCodes, enabled: live });
  const gems = useQuery({ queryKey: ['gems-mine'], queryFn: myGems, enabled: live });
  const [use, setUse] = useState<AppliesTo>('photo_session');
  const [busy, setBusy] = useState(false);

  if (!live) return <Empty icon="diamond-outline" title={t('gems.title')} text={t('gems.needs_connection')} />;

  const balance = points.data ?? 0;
  const refresh = () => Promise.all(['gem-points', 'gem-codes', 'gems-mine'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  const fail = (e: unknown) => {
    const key = gemErrorKey(e);
    Alert.alert(t('gems.title'), key ? t(key) : e instanceof Error ? e.message : String(e));
  };

  const doRedeem = (pts: number, pct: number) =>
    Alert.alert(t('gems.redeem_confirm_title'), t('gems.redeem_confirm', { points: pts, percent: pct, what: t(`gems.for_${use}`) }), [
      { text: t('gems.cancel'), style: 'cancel' },
      {
        text: t('gems.redeem'),
        onPress: async () => {
          setBusy(true);
          try {
            const code = await redeem(pts, use);
            await refresh();
            Alert.alert(t('gems.code_ready_title'), t('gems.code_ready', { code }));
          } catch (e) {
            fail(e);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const withdraw = (g: Gem) =>
    Alert.alert(t('gems.withdraw'), g.title, [
      { text: t('gems.cancel'), style: 'cancel' },
      { text: t('gems.withdraw'), style: 'destructive', onPress: () => void withdrawGem(g.id).then(refresh, fail) },
    ]);

  return (
    <Screen edges={[]}>
      <Card style={{ alignItems: 'center', gap: 4, backgroundColor: colors.surface }}>
        <Ionicons name="diamond-outline" size={28} color={colors.primary} />
        <Text style={[font.h1, { color: colors.text }]}>{t('gems.points', { count: balance })}</Text>
        <Muted style={{ textAlign: 'center' }}>{t('gems.intro', { points: GEM_POINTS })}</Muted>
      </Card>
      <Button title={t('gems.send')} icon="add" onPress={() => router.push('/gems/new')} style={{ marginTop: spacing.md }} />

      <Section title={t('gems.redeem_title')}>
        <Muted style={{ marginBottom: spacing.sm }}>{t('gems.redeem_text')}</Muted>
        <Row style={{ flexWrap: 'wrap', marginBottom: spacing.sm }}>
          {(['photo_session', 'studio_booking'] as const).map((a) => (
            <Chip key={a} label={t(`gems.for_${a}`)} selected={use === a} onPress={() => setUse(a)} />
          ))}
        </Row>
        {REDEEM_TIERS.map((tier) => (
          <Row key={tier.points} style={{ justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { color: colors.text, fontWeight: '600' }]}>{t('gems.percent_off', { percent: tier.percent })}</Text>
              <Muted>{t('gems.points', { count: tier.points })}</Muted>
            </View>
            <Button title={t('gems.redeem')} small disabled={busy || balance < tier.points} onPress={() => doRedeem(tier.points, tier.percent)} />
          </Row>
        ))}
      </Section>

      {codes.data?.length ? (
        <Section title={t('gems.my_codes')}>
          <Muted style={{ marginBottom: spacing.sm }}>{t('gems.codes_text')}</Muted>
          {codes.data.map((c) => (
            <Card key={c.code} style={{ marginBottom: spacing.sm, opacity: c.usedAt ? 0.6 : 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text selectable style={[font.h3, { color: colors.text, letterSpacing: 1, writingDirection: 'ltr' }]}>{c.code}</Text>
                {c.usedAt ? (
                  <Badge label={t('gems.used_on', { date: formatDate(c.usedAt) })} color={colors.textMuted} />
                ) : (
                  <Pressable hitSlop={8} accessibilityLabel={t('gems.share')} onPress={() => void Share.share({ message: t('gems.share_message', { code: c.code, percent: c.percent }) })}>
                    <Ionicons name="share-outline" size={20} color={colors.primary} />
                  </Pressable>
                )}
              </Row>
              <Muted>{t('gems.code_line', { percent: c.percent, what: t(`gems.for_${c.appliesTo}`) })}</Muted>
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title={t('gems.my_gems')}>
        {!gems.data?.length ? (
          <Muted>{t('gems.none_yet')}</Muted>
        ) : (
          gems.data.map((g) => (
            <Card key={g.id} style={{ marginBottom: spacing.sm, flexDirection: 'row', gap: spacing.md }}>
              <Image source={{ uri: g.photoUrl }} style={{ width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.border }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[font.body, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>{g.title}</Text>
                <Muted numberOfLines={1}>{g.location}</Muted>
                <Row>
                  <Badge label={t(`gems.status_${g.status}`)} color={STATUS_COLOR[g.status]} />
                  {g.status === 'approved' ? <Muted>+{GEM_POINTS}</Muted> : null}
                  {g.status === 'pending' ? (
                    <Pressable hitSlop={6} onPress={() => withdraw(g)}>
                      <Muted style={{ color: colors.danger }}>{t('gems.withdraw')}</Muted>
                    </Pressable>
                  ) : null}
                </Row>
                {g.status === 'rejected' && g.rejectReason ? <Muted>{g.rejectReason}</Muted> : null}
              </View>
            </Card>
          ))
        )}
      </Section>
    </Screen>
  );
}
