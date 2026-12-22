import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Badge, Empty, Muted, Screen } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';
import { contextLabel, t } from '../../src/i18n';
import { Dot } from '../../src/components/Dot';
import { isUnread, useReadAt } from '../../src/lib/readState';

export default function Messages() {
  const { conversations } = useStore();
  const readAt = useReadAt();
  if (!conversations.length) return <Empty icon="chatbubbles-outline" title={t('messages_index.no_messages_yet')} text={t('messages_index.message_a_photographer_studio_or')} />;
  return (
    <Screen edges={[]}>
      {conversations.map((c) => {
        const last = c.messages[c.messages.length - 1];
        return (
          <Pressable
            key={c.id}
            onPress={() => router.push(`/messages/${c.id}`)}
            style={{ flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}
          >
            <Avatar uri={c.withAvatar || undefined} name={c.withName} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Text style={[font.h3, { flexShrink: 1 }]}>{c.withName}</Text>
                {readAt && isUnread(c, readAt) ? <Dot /> : null}
              </View>
              {c.isCollaboration ? <Badge label={t('messages_index.collaboration_inquiry')} color={colors.goldText} /> : <Muted>{contextLabel(c.context)}</Muted>}
              <Muted numberOfLines={1}>{last ? `${last.fromMe ? 'You: ' : ''}${last.text}` : t('messages_index.no_messages_yet')}</Muted>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}
