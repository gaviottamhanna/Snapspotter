import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Share, Text, View } from 'react-native';
import { Button, Card, Empty, Field, ListItem, Muted, Row, Screen, Section, formatDate } from '../src/components/ui';
import { t } from '../src/i18n';
import { myPoints } from '../src/lib/gems';
import {
  BOOST_TIERS, INVITER_POINTS, WELCOME_POINTS, featureWithPoints, inviteErrorKey, myInviteCode, myInvites, useInviteCode,
} from '../src/lib/inviteFriends';
import type { ProKind } from '../src/lib/plans';
import { backendEnabled } from '../src/lib/supabase';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

const PLAY_LINK = 'https://play.google.com/store/apps/details?id=com.gaviotta.snapspotter';

/** Account → Invite a friend (owner, 13 Dec 2026): my code, points, Featured with points, a friend's code. */
export default function InviteFriends() {
  const store = useStore();
  const qc = useQueryClient();
  const live = backendEnabled && !!store.authUid;
  const code = useQuery({ queryKey: ['invite-code'], queryFn: myInviteCode, enabled: live });
  const invites = useQuery({ queryKey: ['invites'], queryFn: myInvites, enabled: live });
  const points = useQuery({ queryKey: ['gem-points'], queryFn: myPoints, enabled: live });
  const [friendCode, setFriendCode] = useState('');
  const [busy, setBusy] = useState(false);

  if (!live) return <Empty icon="gift-outline" title={t('invite_friend.title')} text={t('invite_friend.sign_in')} />;

  const balance = points.data ?? 0;
  const refresh = () => Promise.all(['invites', 'gem-points', 'boosted-pages'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  const fail = (e: unknown) => {
    const key = inviteErrorKey(e);
    Alert.alert(t('invite_friend.title'), key ? t(key) : e instanceof Error ? e.message : String(e));
  };
  const message = code.data ? t('invite_friend.share_message', { code: code.data, link: PLAY_LINK }) : '';

  const useCode = async () => {
    setBusy(true);
    try {
      const name = await useInviteCode(friendCode);
      setFriendCode('');
      await refresh();
      Alert.alert(t('invite_friend.title'), t('invite_friend.code_saved', { name, points: WELCOME_POINTS }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  // My live pages that can be featured with points.
  const pages: { kind: ProKind; name: string }[] = [
    ...(store.photographer?.status === 'published' ? [{ kind: 'photographer' as const, name: store.photographer.displayName }] : []),
    ...(store.studio?.status === 'published' ? [{ kind: 'studio' as const, name: store.studio.name }] : []),
  ];
  const feature = (kind: ProKind, name: string, pts: number, days: number) =>
    Alert.alert(t('invite_friend.feature_confirm_title'), t('invite_friend.feature_confirm', { name, days, points: pts }), [
      { text: t('gems.cancel'), style: 'cancel' },
      {
        text: t('invite_friend.feature_yes'),
        onPress: async () => {
          setBusy(true);
          try {
            const until = await featureWithPoints(kind, store.authUid!, pts);
            await refresh();
            Alert.alert(t('invite_friend.title'), t('invite_friend.featured_until', { name, date: formatDate(until) }));
          } catch (e) {
            fail(e);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <Screen edges={[]}>
      <Muted>{t('invite_friend.intro', { inviter: INVITER_POINTS, friend: WELCOME_POINTS })}</Muted>

      <Card style={{ marginTop: spacing.lg, alignItems: 'center', gap: spacing.sm }}>
        <Muted>{t('invite_friend.your_code')}</Muted>
        <Text style={[font.h1, { letterSpacing: 2 }]} selectable>
          {code.data ?? '…'}
        </Text>
        <Row style={{ alignSelf: 'stretch' }}>
          <Button title={t('invite_friend.share_whatsapp')} icon="logo-whatsapp" style={{ flex: 1, backgroundColor: '#25D366' }} small disabled={!code.data} onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`)} />
          <Button title={t('invite_friend.share')} icon="share-outline" variant="secondary" style={{ flex: 1 }} small disabled={!code.data} onPress={() => void Share.share({ message })} />
        </Row>
      </Card>

      <Row style={{ marginTop: spacing.md, gap: spacing.sm }}>
        <Card style={{ flex: 1, padding: spacing.md }}>
          <Text style={font.h2}>{invites.data?.invited ?? 0}</Text>
          <Muted>{t('invite_friend.friends_invited')}</Muted>
        </Card>
        <Card style={{ flex: 1, padding: spacing.md }}>
          <Text style={font.h2}>{invites.data?.rewarded ?? 0}</Text>
          <Muted>{t('invite_friend.friends_live')}</Muted>
        </Card>
        <Card style={{ flex: 1, padding: spacing.md }}>
          <Text style={font.h2}>{balance}</Text>
          <Muted>{t('invite_friend.my_points')}</Muted>
        </Card>
      </Row>

      <Section title={t('invite_friend.feature_title')}>
        <Muted>{t('invite_friend.feature_text')}</Muted>
        {pages.length ? (
          pages.map((p) => (
            <View key={p.kind} style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, gap: spacing.sm }}>
              <Text style={font.label}>{p.name}</Text>
              <Row>
                {BOOST_TIERS.map((b) => (
                  <Button
                    key={b.points}
                    title={t('invite_friend.feature_tier', { days: b.days, points: b.points })}
                    icon="sparkles-outline"
                    small
                    variant={balance >= b.points ? 'primary' : 'secondary'}
                    disabled={busy || balance < b.points}
                    style={{ flex: 1 }}
                    onPress={() => feature(p.kind, p.name, b.points, b.days)}
                  />
                ))}
              </Row>
            </View>
          ))
        ) : (
          <Muted style={{ marginTop: spacing.sm }}>{t('invite_friend.no_live_page')}</Muted>
        )}
        <ListItem icon="diamond-outline" title={t('invite_friend.other_rewards')} subtitle={t('invite_friend.other_rewards_sub')} onPress={() => router.push('/gems')} />
      </Section>

      {invites.data && !invites.data.usedCode ? (
        <Section title={t('invite_friend.have_code')}>
          <Muted>{t('invite_friend.have_code_text', { points: WELCOME_POINTS })}</Muted>
          <Field value={friendCode} onChangeText={(v) => setFriendCode(v.toUpperCase())} placeholder="SNAP-XXXXX" autoCapitalize="characters" autoCorrect={false} style={{ marginTop: spacing.sm }} />
          <Button title={t('invite_friend.use_code')} disabled={busy || friendCode.trim().length < 6} onPress={() => void useCode()} />
        </Section>
      ) : null}
    </Screen>
  );
}
