import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Image, Linking, Text, View, useWindowDimensions } from 'react-native';
import { InstagramButton, WhatsAppButton } from '../../src/components/contact';
import { whatsappMessage } from '../../src/lib/contact';
import { SaveButton } from '../../src/components/cards';
import { Avatar, Badge, Body, Button, Empty, ListItem, Muted, Row, Screen, Section } from '../../src/components/ui';
import { MY_CREATOR_ID, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function CreatorProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { creators, user } = useStore();
  const { width } = useWindowDimensions();
  const c = creators.find((x) => x.id === id);
  if (!c) return <Empty icon="sparkles-outline" title="Creator not found" />;
  const isMe = c.id === MY_CREATOR_ID;
  const canInvite = !isMe && !!user && (user.roles.includes('photographer') || user.roles.includes('studio'));
  const tile = (width - spacing.lg * 2 - spacing.xs) / 2;
  const handle = (h: string) => h.replace(/^@/, '');

  return (
    <Screen edges={[]}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Avatar uri={c.avatar} size={80} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={font.h2}>{c.name}</Text>
          <Muted>{c.region}</Muted>
          {c.openToCollab ? <Badge label="Open to collaborations" color={colors.success} /> : null}
        </View>
        <SaveButton kind="creator" id={c.id} />
      </Row>
      <Row style={{ flexWrap: 'wrap', marginTop: spacing.md }}>
        {c.contentTypes.map((t) => (
          <Badge key={t} label={t} color={colors.accent} />
        ))}
      </Row>
      <Body style={{ marginTop: spacing.md }}>{c.bio}</Body>

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {!isMe ? <WhatsAppButton number={c.whatsapp} title="Chat on WhatsApp" message={whatsappMessage.creator(c.name)} /> : null}
        <InstagramButton username={c.instagram ? handle(c.instagram) : undefined} />
      </View>

      {canInvite ? (
        <Button
          title="Invite to Collaborate"
          icon="sparkles-outline"
          style={{ marginTop: spacing.lg }}
          onPress={() => router.push({ pathname: '/request/new', params: { kind: 'collaboration', id: c.id } })}
        />
      ) : null}

      <Section title="Social">
        {c.tiktok ? (
          <ListItem icon="logo-tiktok" title={c.tiktok} onPress={() => Linking.openURL(`https://tiktok.com/@${handle(c.tiktok!)}`)} />
        ) : null}
      </Section>

      <Section title="Work examples">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {c.samples.map((uri, i) => (
            <Image key={uri + i} source={{ uri }} style={{ width: tile, height: tile * 1.3, borderRadius: radius.sm, backgroundColor: colors.surface }} />
          ))}
        </View>
      </Section>
    </Screen>
  );
}
