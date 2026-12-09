import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { t } from '../i18n';
import { REEL_URL, reelPlatform, type ProKind } from '../lib/plans';
import { addReel, deleteReel, listMyReels, listReels, setReelPublished, type Reel } from '../lib/reels';
import { backendEnabled } from '../lib/supabase';
import { colors, font, radius, spacing } from '../theme';
import { Button, Field, Muted, Row } from './ui';

const ICONS = { instagram: 'logo-instagram', tiktok: 'logo-tiktok', youtube: 'logo-youtube' } as const;

function ReelRow({ reel, right }: { reel: Reel; right?: React.ReactNode }) {
  const p = reelPlatform(reel.url);
  return (
    <Row style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }} onPress={() => void Linking.openURL(reel.url)}>
        <Ionicons name={p ? ICONS[p] : 'play-circle-outline'} size={22} color={reel.published ? colors.primary : colors.textMuted} />
        <Text style={[font.body, { flex: 1, color: reel.published ? colors.text : colors.textMuted }]} numberOfLines={1}>
          {reel.url.replace(/^https:\/\/(www\.)?/, '')}
        </Text>
      </Pressable>
      {right}
    </Row>
  );
}

/** Reels on a public photographer / studio page. Shows nothing when the page has none. */
export function ReelsList({ kind, id }: { kind: ProKind; id: string }) {
  const q = useQuery({ queryKey: ['reels', kind, id], queryFn: () => listReels(kind, id), enabled: backendEnabled });
  const reels = q.data ?? [];
  if (!reels.length) return null;
  return (
    <View style={{ marginTop: spacing.lg }}>
      <Text style={[font.h3, { marginBottom: spacing.xs }]}>{t('reels.title')}</Text>
      {reels.map((r) => (
        <ReelRow key={r.id} reel={r} right={<Ionicons name="open-outline" size={18} color={colors.textMuted} />} />
      ))}
    </View>
  );
}

/** The owner's reel links, within the plan's limit. */
export function ReelsEditor({ kind, uid, limit, unlimited }: { kind: ProKind; uid: string | null; limit: number; unlimited?: boolean }) {
  const qc = useQueryClient();
  const key = ['my-reels', kind];
  const q = useQuery({ queryKey: key, queryFn: () => listMyReels(kind, uid!), enabled: backendEnabled && !!uid });
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const reels = q.data ?? [];
  const shown = reels.filter((r) => r.published).length;
  const valid = REEL_URL.test(url.trim());

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
      Alert.alert(t('reels.title'), msg.includes('REEL_LIMIT') ? t('plans.reel_limit', { count: limit }) : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginBottom: spacing.lg, padding: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.md }}>
      <Text style={font.h3}>{t('reels.title')}</Text>
      <Muted style={{ marginVertical: spacing.xs }}>{unlimited ? t('reels.free_shown', { count: shown }) : t('reels.shown_of', { shown, count: limit })}</Muted>
      {!backendEnabled || !uid ? (
        <Muted>{t('reels.needs_connection')}</Muted>
      ) : limit === 0 && !reels.length ? (
        <>
          <Muted>{t('reels.not_in_plan')}</Muted>
          <Button title={t('plans.see_plans')} small variant="ghost" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })} />
        </>
      ) : (
        <>
          {reels.map((r) => (
            <ReelRow
              key={r.id}
              reel={r}
              right={
                <Row style={{ gap: spacing.md }}>
                  <Pressable hitSlop={6} disabled={busy} onPress={() => void run(() => setReelPublished(r.id, !r.published))}>
                    <Ionicons name={r.published ? 'eye' : 'eye-off-outline'} size={20} color={r.published ? colors.success : colors.textMuted} />
                  </Pressable>
                  <Pressable hitSlop={6} disabled={busy} onPress={() => void run(() => deleteReel(r.id))}>
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </Row>
              }
            />
          ))}
          <Field
            value={url}
            onChangeText={setUrl}
            placeholder="https://www.instagram.com/reel/…"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            error={url.trim() && !valid ? t('reels.bad_link') : undefined}
            style={{ marginTop: spacing.md }}
          />
          <Button
            title={t('reels.add')}
            small
            icon="add"
            disabled={!valid || busy || shown >= limit}
            onPress={() => void run(async () => {
              await addReel(kind, uid, url, reels.length);
              setUrl('');
            })}
          />
          {shown >= limit ? <Muted style={{ marginTop: spacing.xs }}>{t('plans.reel_limit', { count: limit })}</Muted> : null}
        </>
      )}
    </View>
  );
}
