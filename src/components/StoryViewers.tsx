import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { t } from '../i18n';
import { storyViewers } from '../lib/proStories';
import { colors, font, radius, spacing } from '../theme';
import { Avatar, Muted } from './ui';

/** Who watched one of my stories (owner, 9 Dec 2026: "i want to see who see my story"). */
export function StoryViewersSheet({ storyId, onClose }: { storyId: string | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['story-viewers', storyId], queryFn: () => storyViewers(storyId!), enabled: !!storyId });
  return (
    <Modal visible={!!storyId} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={onClose} accessibilityLabel={t('pro_stories.close')} />
      <View style={{ maxHeight: '70%', backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
          <Ionicons name="eye-outline" size={20} color={colors.text} />
          <Text style={[font.h3, { flex: 1, marginStart: spacing.sm }]}>{t('pro_stories.seen_by', { count: q.data?.length ?? 0 })}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t('pro_stories.close')}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>
        {q.isLoading ? <ActivityIndicator /> : !q.data?.length ? (
          <Muted>{t('pro_stories.no_views')}</Muted>
        ) : (
          <FlatList
            data={q.data}
            keyExtractor={(v) => v.id}
            renderItem={({ item }) => (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
                <Avatar uri={item.avatar ?? undefined} name={item.name} size={40} />
                <Text style={[font.body, { flex: 1 }]} numberOfLines={1}>{item.name}</Text>
                <Muted>{new Date(item.seenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Muted>
              </View>
            )}
          />
        )}
      </View>
    </Modal>
  );
}
