import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, Image, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Badge, Button, Empty, Muted, Row, Screen } from '../../src/components/ui';
import { pickImages } from '../../src/pickImages';
import { BASIC_PHOTO_LIMIT, ProKind, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export const LIMIT_MESSAGE = `Your Basic profile includes up to ${BASIC_PHOTO_LIMIT} published photos. Start your 2-month free trial to publish more.`;

export default function ManagePortfolio() {
  const { kind = 'photographer' } = useLocalSearchParams<{ kind: ProKind }>();
  const store = useStore();
  const page = kind === 'photographer' ? store.photographer : store.studio;
  const { width } = useWindowDimensions();
  if (!page) return <Empty icon="images-outline" title="Create your page first" />;

  const used = publishedCount(page);
  const limit = photoLimit(page);
  const tile = (width - spacing.lg * 2 - spacing.sm) / 2;

  const showLimit = () =>
    Alert.alert(
      'Photo limit reached',
      page.subscription.trialUsed ? `Your Basic profile includes up to ${BASIC_PHOTO_LIMIT} published photos. Subscribe to publish more.` : LIMIT_MESSAGE,
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: page.subscription.trialUsed ? 'See plans' : 'Start free trial',
          onPress: () => router.push({ pathname: '/pro/subscription', params: { kind } }),
        },
      ],
    );

  const upload = async () => {
    const uris = await pickImages(true);
    uris.forEach((u) => store.addPhoto(kind, u));
    if (uris.length && used + uris.length > limit) {
      Alert.alert('Saved as drafts', `${used + uris.length - limit} photo(s) were saved as drafts because you reached your limit of ${limit} published photos.`);
    }
  };

  return (
    <Screen edges={[]}>
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.lg }}>
        <Text style={font.h2}>
          {used} of {limit} photos used
        </Text>
        <View style={{ height: 8, backgroundColor: colors.border, borderRadius: 4, marginTop: spacing.sm, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, (used / limit) * 100)}%`, height: 8, backgroundColor: used >= limit ? colors.warning : colors.primary }} />
        </View>
        <Muted style={{ marginTop: spacing.sm }}>
          {page.subscription.plan === 'basic'
            ? 'Basic plan. Drafts stay saved and are only visible to you.'
            : page.subscription.plan === 'trial'
              ? 'Free trial active — publish more photos.'
              : 'Paid plan.'}
        </Muted>
        {page.subscription.plan === 'basic' ? (
          <Button
            title={page.subscription.trialUsed ? 'See plans' : 'Start 2-month free trial'}
            variant="ghost"
            small
            style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
            onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })}
          />
        ) : null}
      </View>

      <Button title="Upload photos" icon="cloud-upload-outline" onPress={upload} />
      <Muted style={{ marginVertical: spacing.md }}>Tap ★ to choose the cover. Use the arrows to reorder.</Muted>

      {page.photos.length === 0 ? (
        <Empty icon="images-outline" title="No photos yet" text="Upload your best work. The first photo becomes your cover." />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {page.photos.map((ph, i) => {
            const isCover = page.coverId === ph.id;
            return (
              <View key={ph.id} style={{ width: tile }}>
                <Image
                  source={{ uri: ph.uri }}
                  style={{ width: tile, height: tile * 1.2, borderRadius: radius.md, opacity: ph.published ? 1 : 0.45, backgroundColor: colors.surface }}
                />
                <View style={{ position: 'absolute', top: 8, left: 8, gap: 4 }}>
                  {isCover ? <Badge label="Cover" color={colors.goldText} /> : null}
                  {!ph.published ? <Badge label="Draft" color={colors.text} /> : null}
                </View>
                <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                  <Pressable hitSlop={6} onPress={() => store.movePhoto(kind, ph.id, -1)} disabled={i === 0}>
                    <Ionicons name="chevron-back" size={20} color={i === 0 ? colors.border : colors.text} />
                  </Pressable>
                  <Pressable hitSlop={6} onPress={() => store.setCover(kind, ph.id)}>
                    <Ionicons name={isCover ? 'star' : 'star-outline'} size={20} color={isCover ? colors.goldText : colors.text} />
                  </Pressable>
                  <Pressable
                    hitSlop={6}
                    onPress={() => {
                      const res = store.togglePublish(kind, ph.id);
                      if (res.limitReached) showLimit();
                    }}
                  >
                    <Ionicons name={ph.published ? 'eye' : 'eye-off-outline'} size={20} color={ph.published ? colors.success : colors.textMuted} />
                  </Pressable>
                  <Pressable
                    hitSlop={6}
                    onPress={() =>
                      Alert.alert('Delete photo?', '', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => store.removePhoto(kind, ph.id) },
                      ])
                    }
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                  <Pressable hitSlop={6} onPress={() => store.movePhoto(kind, ph.id, 1)} disabled={i === page.photos.length - 1}>
                    <Ionicons name="chevron-forward" size={20} color={i === page.photos.length - 1 ? colors.border : colors.text} />
                  </Pressable>
                </Row>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
