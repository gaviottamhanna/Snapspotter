import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Avatar, Badge, Button, ChipSelect, Empty, formatDate, Muted, Row, Screen } from '../../src/components/ui';
import { WATERMARKS, type Watermark } from '../../src/types';
import { pickImages } from '../../src/pickImages';
import { ProKind, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { CodePartnerEditor } from '../../src/components/CodePartner';
import { ReelsEditor } from '../../src/components/Reels';
import { limitsOf } from '../../src/lib/plans';
import { isLocalUri } from '../../src/lib/upload';
import { colors, font, radius, spacing } from '../../src/theme';
import { Photo } from '../../src/components/Photo';
import { dirIcon, t } from '../../src/i18n';


export default function ManagePortfolio() {
  const { kind = 'photographer' } = useLocalSearchParams<{ kind: ProKind }>();
  const store = useStore();
  const page = kind === 'photographer' ? store.photographer : store.studio;
  const { width } = useWindowDimensions();
  if (!page) return <Empty icon="images-outline" title={t('pro_portfolio.create_your_page_first')} />;

  const used = publishedCount(page);
  const uploading = page.photos.filter((ph) => isLocalUri(ph.uri)).length;
  const limit = photoLimit(page, kind);
  // Owner (9 Dec 2026): the free months show 5 photos and 1 reel.
  const free = page.subscription.plan === 'trial';
  // SnapSpotter's own pages: no limits (owner, 9 Dec 2026).
  const house = page.subscription.plan === 'paid' && page.subscription.tier === 'house';
  const tile = (width - spacing.lg * 2 - spacing.sm) / 2;

  const showLimit = () =>
    Alert.alert(
      t('pro_portfolio.photo_limit_reached'),
      t('plans.photo_limit_upgrade', { count: limit }),
      [
        { text: t('pro_portfolio.not_now'), style: 'cancel' },
        {
          text: t('pro_portfolio.see_plans'),
          onPress: () => router.push({ pathname: '/pro/subscription', params: { kind } }),
        },
      ],
    );

  const upload = async () => {
    const uris = await pickImages(true);
    store.addPhotos(kind, uris);
    if (uris.length && used + uris.length > limit) {
      Alert.alert(t('pro_portfolio.saved_as_drafts'), t('pro_portfolio.photo_s_were_saved_as', { limit: used + uris.length - limit, limit2: limit }));
    }
  };

  return (
    <Screen edges={[]}>
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.lg }}>
        {house ? (
          <Text style={font.h2}>{t('plans.house_photos', { count: used })}</Text>
        ) : (
          <Text style={font.h2}>{t('pro_portfolio.used_of_limit', { used, count: limit })}</Text>
        )}
        {house ? null : <View style={{ height: 8, backgroundColor: colors.border, borderRadius: 4, marginTop: spacing.sm, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, (used / limit) * 100)}%`, height: 8, backgroundColor: used >= limit ? colors.warning : colors.primary }} />
        </View>}
        <Muted style={{ marginTop: spacing.sm }}>
          {page.subscription.plan === 'basic'
            ? t('pro_portfolio.basic_plan_drafts_stay_saved')
            : house
              ? t('plans.house_text')
            : free
              ? t('plans.free_limits', { date: page.subscription.trialEnd ? formatDate(page.subscription.trialEnd) : '—' })
              : t('plans.on_plan', { plan: t(`plans.tier_${page.subscription.tier ?? 'starter'}`) })}
        </Muted>
        <Button
          title={t('pro_portfolio.see_plans')}
          variant="ghost"
          small
          style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
          onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })}
        />
      </View>

      <ReelsEditor kind={kind} uid={store.authUid} limit={limitsOf(kind, page.subscription).reels} unlimited={house} />
      <CodePartnerEditor kind={kind} uid={store.authUid} />

      <View style={{ marginBottom: spacing.lg }}>
        <Text style={font.h3}>{t('watermark.title')}</Text>
        <Muted style={{ marginVertical: spacing.xs }}>{t('watermark.text')}</Muted>
        <ChipSelect
          options={WATERMARKS}
          value={page.watermark ?? 'off'}
          allowNone={false}
          onChange={(w: Watermark | null) => w && store.setWatermark(kind, w)}
          labelOf={(w) => (w === 'name' ? t('watermark.name', { name: kind === 'photographer' ? store.photographer?.displayName || '…' : store.studio?.name || '…' }) : t(`watermark.${w}`))}
        />
      </View>

      {kind === 'photographer' && store.photographer ? (
        <Row style={{ marginBottom: spacing.lg }}>
          <Avatar uri={store.photographer.avatar} name={store.photographer.displayName} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={font.label}>{t('pro_portfolio.profile_photo')}</Text>
            <Muted>{t('pro_portfolio.profile_photo_hint')}</Muted>
          </View>
          <Button
            title={store.photographer.avatar ? t('pro_portfolio.change') : t('pro_portfolio.add')}
            small
            variant="secondary"
            onPress={async () => {
              const [uri] = await pickImages(false);
              if (uri) store.savePhotographer({ avatar: uri });
            }}
          />
        </Row>
      ) : null}

      <Button title={t('pro_portfolio.upload_photos')} icon="cloud-upload-outline" onPress={upload} />
      {uploading > 0 ? (
        <Row style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.surface }}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Muted style={{ flex: 1 }}>{t('pro_portfolio.uploading_count', { count: uploading })}</Muted>
        </Row>
      ) : null}
      <Muted style={{ marginVertical: spacing.md }}>{t('pro_portfolio.tap_to_choose_the_cover')}</Muted>

      {page.photos.length === 0 ? (
        <Empty icon="images-outline" title={t('pro_portfolio.no_photos_yet')} text={t('pro_portfolio.upload_your_best_work_the')} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {page.photos.map((ph, i) => {
            const isCover = page.coverId === ph.id;
            return (
              <View key={ph.id} style={{ width: tile }}>
                <Photo uri={ph.uri} thumb
                  style={{ width: tile, height: tile * 1.2, borderRadius: radius.md, opacity: ph.published ? 1 : 0.45, backgroundColor: colors.surface }}
                />
                {isLocalUri(ph.uri) ? (
                  <View style={{ position: 'absolute', top: 0, start: 0, width: tile, height: tile * 1.2, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.25)' }}>
                    <ActivityIndicator color={colors.white} size="large" />
                  </View>
                ) : null}
                <View style={{ position: 'absolute', top: 8, start: 8, gap: 4 }}>
                  {isCover ? <Badge label={t('pro_portfolio.cover')} color={colors.goldText} /> : null}
                  {!ph.published ? <Badge label={t('pro_portfolio.draft')} color={colors.text} /> : null}
                  {isLocalUri(ph.uri) ? <Badge label={t('pro_portfolio.uploading')} color={colors.primary} /> : null}
                  {ph.moderation === 'pending' ? <Badge label={t('pro_portfolio.being_checked')} color={colors.goldText} /> : null}
                  {ph.moderation === 'flagged' ? <Badge label={t('pro_portfolio.not_shown')} color={colors.danger} /> : null}
                </View>
                <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                  <Pressable hitSlop={6} onPress={() => store.movePhoto(kind, ph.id, -1)} disabled={i === 0}>
                    <Ionicons name={dirIcon('chevron-back')} size={20} color={i === 0 ? colors.border : colors.text} />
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
                      Alert.alert(t('pro_portfolio.delete_photo'), '', [
                        { text: t('pro_portfolio.cancel'), style: 'cancel' },
                        { text: t('pro_portfolio.delete'), style: 'destructive', onPress: () => store.removePhoto(kind, ph.id) },
                      ])
                    }
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                  <Pressable hitSlop={6} onPress={() => store.movePhoto(kind, ph.id, 1)} disabled={i === page.photos.length - 1}>
                    <Ionicons name={dirIcon('chevron-forward')} size={20} color={i === page.photos.length - 1 ? colors.border : colors.text} />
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
