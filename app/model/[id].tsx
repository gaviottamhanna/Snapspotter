import { useQuery } from '@tanstack/react-query';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { PhotoViewer } from '../../src/components/PhotoViewer';
import { Photo } from '../../src/components/Photo';
import { WhatsAppButton } from '../../src/components/contact';
import { SafetyActions } from '../../src/components/Safety';
import { ReviewsSection } from '../../src/components/Reviews';
import { Badge, Body, Button, Empty, ListItem, Muted, Row, Screen, Section } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { ageOf, getModel, modelContact, modelErrorKey, reviewModel } from '../../src/lib/models';
import { openInstagram } from '../../src/lib/contact';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

/** A model's page (owner, 16 Dec 2026): photos, gender, age, height, types of modelling, WhatsApp. */
export default function ModelPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { authUid, isAdmin } = useStore();
  const { width } = useWindowDimensions();
  const [viewing, setViewing] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['model', id], queryFn: () => getModel(String(id)) });
  const m = q.data;
  if (q.isLoading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  if (!m) return <Empty icon="person-outline" title={t('model.not_found')} />;
  const own = !!authUid && m.ownerId === authUid;
  const tile = (width - spacing.lg * 2 - spacing.xs) / 2;
  const number = () =>
    modelContact(m.id).catch((e) => {
      Alert.alert(t('model.failed'), t(modelErrorKey(e)));
      return undefined;
    });
  const review = (approve: boolean) =>
    reviewModel(m.id, approve).then(() => { void q.refetch(); }, (e) => Alert.alert(t('model.failed'), t(modelErrorKey(e))));
  // Owner (30 Dec 2026): tap a photo to see it full screen, but no screenshots.
  const gallery = [m.photoUrl, ...m.photos].filter((u): u is string => !!u);
  const open = (uri: string) => setViewing(Math.max(0, gallery.indexOf(uri)));
  const facts: [string, string][] = [
    [t('model.gender'), t(`model.gender_${m.gender}`)],
    [t('model.age'), String(ageOf(m.birthYear))],
    ...(m.heightCm ? [[t('model.height'), t('model.height_n', { cm: m.heightCm })] as [string, string]] : []),
    [t('model.experience'), t(`model.exp_${m.experience}`)],
    ...(m.region ? [[t('jobs.region'), tOpt(m.region)] as [string, string]] : []),
    ...(m.rateFromUsd != null ? [[t('model.rate'), t('model.from', { price: m.rateFromUsd })] as [string, string]] : []),
  ];

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: m.name }} />
      {Platform.OS === 'android' ? <NoScreenshots /> : null}
      {m.photoUrl ? (
        <Pressable onPress={() => open(m.photoUrl!)} accessibilityRole="imagebutton" accessibilityLabel={t('model.open_photo')}>
          <Photo uri={m.photoUrl} style={{ width: '100%', height: width * 1.2, borderRadius: radius.lg, backgroundColor: colors.surface }} />
        </Pressable>
      ) : null}
      <View style={{ gap: 4, marginTop: spacing.md }}>
        <Text style={font.h2}>{m.name}</Text>
        <Muted>{t('model.badge')}</Muted>
        <Row style={{ flexWrap: 'wrap' }}>
          {m.status !== 'published' ? <Badge label={t(`model.status_${m.status}`)} color={m.status === 'pending' ? colors.warning : colors.danger} /> : null}
          {m.paused ? <Badge label={t('model.paused')} color={colors.textMuted} /> : null}
        </Row>
      </View>

      {m.types.length ? (
        <Row style={{ flexWrap: 'wrap', marginTop: spacing.md }}>
          {m.types.map((s) => <Badge key={s} label={t(`model.type_${s}`)} color={colors.accent} />)}
        </Row>
      ) : null}

      <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
        {facts.map(([k, v]) => (
          <Row key={k} style={{ justifyContent: 'space-between' }}>
            <Muted>{k}</Muted>
            <Text style={font.label}>{v}</Text>
          </Row>
        ))}
      </View>
      {m.about ? <Body style={{ marginTop: spacing.md }}>{m.about}</Body> : null}

      {isAdmin && m.status === 'pending' ? (
        <Row style={{ marginTop: spacing.lg, gap: spacing.sm }}>
          <Button title={t('model.approve')} icon="checkmark" onPress={() => review(true)} style={{ flex: 1 }} />
          <Button title={t('model.decline')} variant="secondary" icon="close" onPress={() => review(false)} style={{ flex: 1 }} />
        </Row>
      ) : null}
      {own ? (
        <Button title={t('model.edit')} variant="secondary" icon="create-outline" onPress={() => router.push('/pro/model')} style={{ marginTop: spacing.lg }} />
      ) : null}
      {!own && m.status === 'published' ? (
        <View style={{ marginTop: spacing.lg }}>
          <WhatsAppButton title={t('model.contact')} message={t('model.whatsapp_message', { name: m.name })} getNumber={number} />
          <Muted style={{ marginTop: spacing.xs }}>{t('model.safety_note')}</Muted>
        </View>
      ) : null}

      {m.instagram ? (
        <Section title={t('creator_id.social')}>
          <ListItem icon="logo-instagram" title={`@${m.instagram}`} onPress={() => openInstagram(m.instagram)} />
        </Section>
      ) : null}

      {m.photos.length ? (
        <Section title={t('model.portfolio')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {m.photos.map((uri, i) => (
              <Pressable key={uri + i} onPress={() => open(uri)} accessibilityRole="imagebutton" accessibilityLabel={t('model.open_photo')}>
                <Photo uri={uri} style={{ width: tile, height: tile * 1.25, borderRadius: radius.sm, backgroundColor: colors.surface }} />
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}

      {/* Owner (22 Dec 2026): stars for models too. */}
      {m.status === 'published' ? <ReviewsSection kind="model" id={m.id} name={m.name} isOwner={own} /> : null}
      {!own ? <SafetyActions target={{ kind: 'model', id: m.id, name: m.name }} afterBlock={() => router.back()} /> : null}
      {viewing !== null ? <PhotoViewer images={gallery} start={viewing} watermark="SnapSpotter" onClose={() => setViewing(null)} /> : null}
    </Screen>
  );
}

/**
 * Android blocks screenshots and screen recording while a model's page is open (the capture comes out black).
 * iPhone does not let apps block screenshots (and blocking recording froze the app, 26 Dec 2026), so there the
 * full-screen photos carry a SnapSpotter watermark instead.
 */
function NoScreenshots() {
  ScreenCapture.usePreventScreenCapture('model-photos');
  return null;
}
