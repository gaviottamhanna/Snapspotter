import { router, useLocalSearchParams } from 'expo-router';
import { takeViewSource } from '../../src/lib/viewSource';
import React, { useEffect } from 'react';
import { Linking, Text, View, useWindowDimensions } from 'react-native';
import { Photo } from '../../src/components/Photo';
import { InstagramButton, WhatsAppButton } from '../../src/components/contact';
import { whatsappMessage } from '../../src/lib/contact';
import { SaveButton } from '../../src/components/cards';
import { Avatar, Badge, Body, Button, Empty, ListItem, Muted, Row, Screen, Section, NameLine } from '../../src/components/ui';
import { AddPhotosPrompt } from '../../src/components/AddPhotosPrompt';
import { MY_CREATOR_ID, useStore } from '../../src/store/AppStore';
import { SafetyActions } from '../../src/components/Safety';
import { ReviewsSection } from '../../src/components/Reviews';
import { colors, font, radius, spacing } from '../../src/theme';
import { t, tOpt } from '../../src/i18n';

export default function CreatorProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { creators, user, track } = useStore();
  const { width } = useWindowDimensions();
  const c = creators.find((x) => x.id === id);
  useEffect(() => {
    if (c && c.id !== MY_CREATOR_ID) track({ kind: 'view', pageKind: 'creator', pageId: c.id, ...takeViewSource() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id]);
  if (!c) return <Empty icon="sparkles-outline" title={t('creator_id.creator_not_found')} />;
  const isMe = c.id === MY_CREATOR_ID;
  const canInvite = !isMe && !!user && (user.roles.includes('photographer') || user.roles.includes('studio'));
  const tile = (width - spacing.lg * 2 - spacing.xs) / 2;
  const handle = (h: string) => h.replace(/^@/, '');

  return (
    <Screen edges={[]}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Avatar uri={c.avatar} name={c.name} size={80} />
        <View style={{ flex: 1, gap: 4 }}>
          <NameLine name={c.name} verified={c.verified} style={font.h2} withLabel />
          <Muted>{tOpt(c.region)}</Muted>
          {c.openToCollab ? <Badge label={t('creator_id.open_to_collaborations')} color={colors.success} /> : null}
        </View>
        <SaveButton kind="creator" id={c.id} />
      </Row>
      <Row style={{ flexWrap: 'wrap', marginTop: spacing.md }}>
        {c.contentTypes.map((ct) => (
          <Badge key={ct} label={tOpt(ct)} color={colors.accent} />
        ))}
      </Row>
      <Body style={{ marginTop: spacing.md }}>{c.bio}</Body>

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {!isMe ? <WhatsAppButton page={{ ...c, kind: 'creator' }} title={t('creator_id.chat_on_whatsapp')} message={whatsappMessage.creator(c.name)} /> : null}
        <InstagramButton page={{ ...c, kind: 'creator', instagram: c.instagram ? handle(c.instagram) : undefined }} />
      </View>

      {canInvite ? (
        <Button
          title={t('creator_id.invite_to_collaborate')}
          icon="sparkles-outline"
          style={{ marginTop: spacing.lg }}
          onPress={() => router.push({ pathname: '/request/new', params: { kind: 'collaboration', id: c.id } })}
        />
      ) : null}

      <Section title={t('creator_id.social')}>
        {c.tiktok ? (
          <ListItem icon="logo-tiktok" title={c.tiktok} onPress={() => Linking.openURL(`https://tiktok.com/@${handle(c.tiktok!)}`)} />
        ) : null}
      </Section>

      {c.samples.length ? (
        <Section title={t('creator_id.work_examples')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {c.samples.map((uri, i) => (
              <Photo key={uri + i} uri={uri} thumb style={{ width: tile, height: tile * 1.3, borderRadius: radius.sm, backgroundColor: colors.surface }} />
            ))}
          </View>
        </Section>
      ) : isMe ? (
        <AddPhotosPrompt onPress={() => router.push('/pro/creator')} />
      ) : null}
      <ReviewsSection kind="creator" id={c.id} name={c.name} isOwner={isMe} />
      {!isMe ? <SafetyActions target={{ kind: 'creator', id: c.id, name: c.name }} afterBlock={() => router.back()} /> : null}
    </Screen>
  );
}
