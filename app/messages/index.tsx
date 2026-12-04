import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Badge, Empty, Muted, Screen } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

export default function Messages() {
  const { conversations } = useStore();
  if (!conversations.length) return <Empty icon="chatbubbles-outline" title="No messages yet" text="Message a photographer, studio or place owner to start a conversation." />;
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
            <Avatar uri={c.withAvatar || undefined} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={font.h3}>{c.withName}</Text>
              {c.isCollaboration ? <Badge label="Collaboration inquiry" color={colors.goldText} /> : <Muted>{c.context}</Muted>}
              <Muted numberOfLines={1}>{last ? `${last.fromMe ? 'You: ' : ''}${last.text}` : 'No messages yet'}</Muted>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}
