import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { InstagramButton, WhatsAppButton, pageHasWhatsApp } from '../../src/components/contact';
import { whatsappMessage } from '../../src/lib/contact';
import { googleMapsUrl } from '../../src/lib/mapsLink';
import { SaveButton, photographerPrice } from '../../src/components/cards';
import { Avatar, Badge, Body, Button, Card, Empty, Muted, Row, Screen, Section, NameLine } from '../../src/components/ui';
import { AddPhotosPrompt } from '../../src/components/AddPhotosPrompt';
import { MY_PHOTOGRAPHER_ID, useStore } from '../../src/store/AppStore';
import { SafetyActions } from '../../src/components/Safety';
import { ReviewsSection } from '../../src/components/Reviews';
import { AcceptsCodesBadge } from '../../src/components/CodePartner';
import { ReelsList } from '../../src/components/Reels';
import { pageId as serverPageId } from '../../src/lib/remote';
import { colors, font, radius, spacing } from '../../src/theme';
import type { Photographer } from '../../src/types';
import { REGION_CENTERS } from '../../src/data/mock';
import { Photo, ProtectedPhoto, watermarkText } from '../../src/components/Photo';
import { t, tJoin, tOpt } from '../../src/i18n';
import { takeViewSource, useViewSource } from '../../src/lib/viewSource';
import { ShareShoot } from '../../src/components/ShareShoot';
import { ClaimThisPage } from '../../src/components/ClaimThisPage';
import { PhotoViewer } from '../../src/components/PhotoViewer';
import { PageMiniSessions } from '@/components/MiniSessions';

export default function PhotographerProfile() {
  const { id, preview } = useLocalSearchParams<{ id: string; preview?: string }>();
  const store = useStore();
  useViewSource('photographer');
  const { width } = useWindowDimensions();
  const [viewing, setViewing] = useState<number | null>(null);

  let p: Photographer | undefined = store.photographers.find((x) => x.id === id);
  // Preview my own draft page exactly as clients will see it.
  if (!p && id === MY_PHOTOGRAPHER_ID && store.photographer) {
    const me = store.photographer;
    const pub = me.photos.filter((x) => x.published);
    p = {
      id,
      name: me.displayName,
      avatar: me.avatar ?? '',
      bio: me.bio,
      regions: me.regions,
      specialties: me.specialties,
      portfolio: [...pub.filter((x) => x.id === me.coverId), ...pub.filter((x) => x.id !== me.coverId)].map((x) => x.uri),
      startingPrice: me.startingPrice ? Number(me.startingPrice) : null,
      packages: me.packages,
      coords: me.pin ?? REGION_CENTERS[me.regions[0] ?? 'Beirut'],
      pinSet: !!me.pin,
      premium: me.subscription.plan === 'paid' && (me.subscription.tier === 'premium' || me.subscription.tier === 'house'),
      mapsUrl: me.mapsUrl,
    };
  }
  useEffect(() => {
    if (p && preview !== '1') {
      store.recordView('photographer', p.id);
      store.track({ kind: 'view', pageKind: 'photographer', pageId: p.id, ...takeViewSource() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);
  if (!p) return <Empty icon="camera-outline" title={t('photographer_id.photographer_not_found')} />;

  const isPreview = preview === '1' || (id === MY_PHOTOGRAPHER_ID && store.photographer?.status !== 'published');
  const studio = p.studioId ? store.studios.find((s) => s.id === p!.studioId) : undefined;
  const tile = (width - spacing.lg * 2 - spacing.xs * 2) / 3;

  const message = () => {
    const conv = store.openConversation(p!.name, p!.avatar, 'Photographer profile', false, { kind: 'photographer', id: p!.id });
    router.push(`/messages/${conv}`);
  };

  return (
    <Screen edges={[]}>
      {isPreview ? (
        <View style={{ backgroundColor: colors.gold + '22', padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg }}>
          <Text style={font.label}>{t('photographer_id.preview_this_is_how_clients')}</Text>
        </View>
      ) : null}

      <Row style={{ alignItems: 'flex-start' }}>
        <Avatar uri={p.avatar} name={p.name} size={80} />
        <View style={{ flex: 1 }}>
          <NameLine name={p.name} verified={p.verified} pro={p.pro} premium={p.premium} style={font.h2} withLabel notVerified={!p.verified} />
          <Muted>{tJoin(p.regions, ' · ')}</Muted>
          <Text style={[font.label, { marginTop: 4 }]}>{photographerPrice(p)}</Text>
        </View>
        <SaveButton kind="photographer" id={p.id} />
      </Row>

      <Row style={{ flexWrap: 'wrap', marginTop: spacing.md }}>
        {p.category === 'filmmaking' ? <Badge label={t('filmmaking.badge')} color={colors.primary} /> : null}
        {p.specialties.map((s) => (
          <Badge key={s} label={tOpt(s)} color={colors.accent} />
        ))}
      </Row>

      {p.bio ? <Body style={{ marginTop: spacing.md }}>{p.bio}</Body> : null}

      {/* Owner (13 Dec 2026): a film maker's page lists their videos (links for now). */}
      {p.category === 'filmmaking' && p.videoLinks?.length ? (
        <View style={{ marginTop: spacing.lg }}>
          <Text style={[font.h3, { marginBottom: spacing.xs }]}>{t('filmmaking.videos')}</Text>
          {p.videoLinks.map((url) => (
            <Pressable key={url} onPress={() => void Linking.openURL(url)} accessibilityRole="link"
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Ionicons name={videoIcon(url)} size={22} color={colors.primary} />
              <Text style={[font.body, { flex: 1 }]} numberOfLines={1}>{url.replace(/^https:\/\/(www\.)?/, '')}</Text>
              <Ionicons name="open-outline" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {!isPreview ? <WhatsAppButton page={{ ...p, kind: 'photographer' }} message={whatsappMessage.photographer(p.name)} /> : null}
        {!isPreview ? <PageMiniSessions kind="photographer" page={{ ...p, kind: 'photographer' }} name={p.name} /> : null}
        <Row>
          <Button title={t('photographer_id.message')} icon="chatbubble-outline" variant="secondary" style={{ flex: 1 }} onPress={message} disabled={isPreview} />
          <Button
            title={t('photographer_id.send_inquiry')}
            variant={pageHasWhatsApp({ ...p, kind: 'photographer' }) ? 'secondary' : 'primary'}
            style={{ flex: 1.2 }}
            disabled={isPreview}
            onPress={() => router.push({ pathname: '/request/new', params: { kind: 'photographer', id: p!.id } })}
          />
        </Row>
        <InstagramButton page={{ ...p, kind: 'photographer' }} />
        {/* Owner (12 Dec 2026): only when the photographer set a place (a link or an exact pin). */}
        {p.mapsUrl || p.pinSet ? (
          <Button title={t('studio_id.open_in_google_maps')} icon="navigate-outline" variant="secondary" style={{ marginTop: spacing.sm }} onPress={() => void Linking.openURL(googleMapsUrl({ ...p, name: p.name }))} />
        ) : null}
        {!isPreview ? <ShareShoot kind="photographer" id={p.id} slug={p.slug} name={p.name} /> : null}
      </View>

      {studio ? (
        <Pressable onPress={() => router.push(`/studio/${studio.id}`)}>
          <Card style={{ marginTop: spacing.lg, flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Photo uri={studio.images[0]} thumb style={{ width: 52, height: 52, borderRadius: radius.sm }} />
            <View style={{ flex: 1 }}>
              <Muted>{t('photographer_id.works_at')}</Muted>
              <NameLine name={studio.name} premium={studio.premium} style={font.h3} />
            </View>
            <Text style={[font.label, { color: colors.primary }]}>{t('photographer_id.view_studio')}</Text>
          </Card>
        </Pressable>
      ) : null}

      {p.packages.length ? (
        <Section title={t('photographer_id.packages')}>
          <View style={{ gap: spacing.sm }}>
            {p.packages.map((pk) => (
              <Card key={pk.name}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={font.h3}>{pk.name}</Text>
                  <Text style={[font.h3, { color: colors.primary }]}>${pk.price}</Text>
                </Row>
                <Muted>{pk.duration}</Muted>
                <Body style={{ marginTop: 4 }}>{pk.includes}</Body>
              </Card>
            ))}
          </View>
        </Section>
      ) : null}

      {p.portfolio.length ? (
        <Section title={t('photographer_id.portfolio')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {p.portfolio.map((uri, i) => (
              <Pressable key={uri + i} onPress={() => setViewing(i)} accessibilityRole="imagebutton" accessibilityLabel={t('photo_viewer.open')}>
                <ProtectedPhoto uri={uri} thumb watermark={watermarkText(p.watermark, p.name)} style={{ width: tile, height: tile * 1.25, borderRadius: radius.sm, backgroundColor: colors.surface }} />
              </Pressable>
            ))}
          </View>
          {viewing !== null ? <PhotoViewer images={p.portfolio} start={viewing} watermark={watermarkText(p.watermark, p.name)} onClose={() => setViewing(null)} /> : null}
        </Section>
      ) : id === MY_PHOTOGRAPHER_ID ? (
        <AddPhotosPrompt onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind: 'photographer' } })} />
      ) : null}
      {p.unclaimed && !isPreview ? <ClaimThisPage kind="photographer" id={p.id} /> : null}
      <AcceptsCodesBadge kind="photographer" id={id === MY_PHOTOGRAPHER_ID ? (store.authUid ? serverPageId('photographer', store.authUid) : '') : p.id} />
      <ReelsList kind="photographer" id={id === MY_PHOTOGRAPHER_ID ? (store.authUid ? serverPageId('photographer', store.authUid) : '') : p.id} />
      {!isPreview || id === MY_PHOTOGRAPHER_ID ? <ReviewsSection kind="photographer" id={p.id} name={p.name} isOwner={id === MY_PHOTOGRAPHER_ID} /> : null}
      {id !== MY_PHOTOGRAPHER_ID && !isPreview ? (
        <SafetyActions target={{ kind: 'photographer', id: p.id, name: p.name }} alsoHide={p.studioId ? [p.studioId] : []} afterBlock={() => router.back()} />
      ) : null}
    </Screen>
  );
}

function videoIcon(url: string): React.ComponentProps<typeof Ionicons>['name'] {
  if (/youtu\.?be/i.test(url)) return 'logo-youtube';
  if (/instagram\.com/i.test(url)) return 'logo-instagram';
  if (/tiktok\.com/i.test(url)) return 'logo-tiktok';
  if (/vimeo\.com/i.test(url)) return 'logo-vimeo';
  return 'play-circle-outline';
}
