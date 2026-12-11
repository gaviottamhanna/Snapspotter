import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { libraryAccess } from '../../src/pickImages';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Switch, Text, View } from 'react-native';
import { Button, ChipSelect, Empty, Field, Muted, Row, Screen } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { deleteStory, myStories, postStory, storyErrorKey, type StoryKind } from '../../src/lib/proStories';
import { backendEnabled } from '../../src/lib/supabase';
import { useStore } from '../../src/store/AppStore';
import { StoryViewersSheet } from '../../src/components/StoryViewers';
import { colors, font, radius, spacing } from '../../src/theme';

/** Post a story (a photo for 24 hours) from one of my pages, and see or delete today's. */
export default function NewStory() {
  const store = useStore();
  const qc = useQueryClient();
  const mine = ([store.photographer && 'photographer', store.studio && 'studio', store.creator && 'creator'].filter(Boolean)) as StoryKind[];
  const [kind, setKind] = useState<StoryKind | null>(mine[0] ?? null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [viewersOf, setViewersOf] = useState<string | null>(null);
  const uid = store.authUid;
  const live = backendEnabled && !!uid && !!kind;
  const { data, isLoading, refetch } = useQuery({ queryKey: ['my-stories', kind], queryFn: () => myStories(kind!, uid!), enabled: live });

  if (!live) {
    return <Screen><Empty icon="sparkles-outline" title={t('pro_stories.need_page')} text={t('pro_stories.need_page_text')} /></Screen>;
  }

  const used = data?.stories.length ?? 0;
  const limit = data?.limit ?? 1;
  const full = !!data && used >= limit;

  const pick = async (camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await libraryAccess();
    if (!perm.granted) return Alert.alert(t('pro_stories.photo_permission'));
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.9 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const post = async () => {
    if (!photo || !own) return;
    setBusy(true);
    try {
      await postStory(uid!, kind!, photo, caption);
      await Promise.all([refetch(), qc.invalidateQueries({ queryKey: ['story-pages'] })]);
      Alert.alert(t('pro_stories.posted'), t('pro_stories.posted_text'));
      router.back();
    } catch (e) {
      Alert.alert(t('pro_stories.not_posted'), t(storyErrorKey(e), { count: limit }));
    } finally {
      setBusy(false);
    }
  };

  const remove = (id: string) =>
    Alert.alert(t('pro_stories.delete_q'), undefined, [
      { text: t('gems.cancel'), style: 'cancel' },
      { text: t('pro_stories.delete'), style: 'destructive', onPress: async () => { await deleteStory(id).catch(() => null); refetch(); qc.invalidateQueries({ queryKey: ['story-pages'] }); } },
    ]);

  return (
    <Screen>
      <Text style={font.h2}>{t('pro_stories.new_title')}</Text>
      <Muted style={{ marginBottom: spacing.lg }}>{t('pro_stories.new_text')}</Muted>

      {mine.length > 1 ? (
        <View style={{ marginBottom: spacing.lg }}>
          <ChipSelect options={mine} value={kind} onChange={(v) => v && setKind(v as StoryKind)} allowNone={false} labelOf={(k) => t(`pro_stories.as_${k}`)} />
        </View>
      ) : null}

      {isLoading ? <ActivityIndicator style={{ marginBottom: spacing.md }} /> : null}

      {full ? (
        <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
          <Muted>{t('pro_stories.limit_reached', { count: limit })}</Muted>
        </View>
      ) : (
        <>
          <Pressable onPress={() => pick(false)} style={{ height: 320, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: spacing.sm }} accessibilityRole="button" accessibilityLabel={t('pro_stories.choose_photo')}>
            {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : (
              <View style={{ alignItems: 'center', gap: 6 }}>
                <Ionicons name="images-outline" size={36} color={colors.textMuted} />
                <Muted>{t('pro_stories.choose_photo')}</Muted>
              </View>
            )}
          </Pressable>
          <Button title={t('pro_stories.take_photo')} icon="camera-outline" variant="ghost" onPress={() => pick(true)} />
          <Field label={t('pro_stories.caption')} value={caption} onChangeText={setCaption} maxLength={200} placeholder={t('pro_stories.caption_hint')} />
          <Row style={{ gap: spacing.sm, marginBottom: spacing.lg, alignItems: 'center' }}>
            <Switch value={own} onValueChange={setOwn} />
            <Text style={[font.body, { flex: 1 }]}>{t('pro_stories.own_photo')}</Text>
          </Row>
          <Button title={t('pro_stories.post')} icon="send" onPress={post} loading={busy} disabled={!photo || !own || busy} />
        </>
      )}

      {data?.stories.length ? (
        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          <Text style={font.h3}>{t('pro_stories.your_today')}</Text>
          {data.stories.map((s) => (
            <Row key={s.id} style={{ gap: spacing.md, alignItems: 'center' }}>
              <Image source={{ uri: s.url }} style={{ width: 56, height: 80, borderRadius: radius.sm, backgroundColor: colors.surface }} />
              <View style={{ flex: 1 }}>
                <Text style={font.body} numberOfLines={2}>{s.caption ?? '—'}</Text>
                <Pressable onPress={() => setViewersOf(s.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityRole="button">
                  <Ionicons name="eye-outline" size={14} color={colors.primary} />
                  <Text style={[font.small, { color: colors.primary }]}>{t('pro_stories.seen_by', { count: s.views ?? 0 })}</Text>
                </Pressable>
                <Muted>{s.expiresAt > Date.now() ? t('pro_stories.ends_in', { count: Math.max(1, Math.ceil((s.expiresAt - Date.now()) / 3600e3)) }) : t('pro_stories.ended')}</Muted>
              </View>
              <Pressable onPress={() => remove(s.id)} hitSlop={10} accessibilityLabel={t('pro_stories.delete')}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </Row>
          ))}
        </View>
      ) : null}
      <StoryViewersSheet storyId={viewersOf} onClose={() => setViewersOf(null)} />
    </Screen>
  );
}
