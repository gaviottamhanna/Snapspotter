import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Empty, Muted } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function Thread() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { conversations, sendMessage, requests } = useStore();
  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);
  const c = conversations.find((x) => x.id === id);
  if (!c) return <Empty icon="chatbubbles-outline" title="Conversation not found" />;
  const request = requests.find((r) => r.conversationId === c.id);

  const send = () => {
    if (!text.trim()) return;
    sendMessage(c.id, text.trim());
    setText('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: c.withName }} />
      <Pressable
        disabled={!request}
        onPress={() => request && router.push(`/requests/${request.id}`)}
        style={{ padding: spacing.md, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
      >
        {c.isCollaboration ? <Badge label="Collaboration inquiry" color={colors.goldText} /> : <Muted>Started from: {c.context}</Muted>}
        {request ? <Text style={[font.label, { color: colors.primary, marginLeft: 'auto' }]}>View request</Text> : null}
      </Pressable>
      <FlatList
        ref={listRef}
        data={c.messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => (
          <View
            style={{
              alignSelf: item.fromMe ? 'flex-end' : 'flex-start',
              backgroundColor: item.fromMe ? colors.primary : colors.surface,
              borderRadius: radius.lg,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              maxWidth: '80%',
            }}
          >
            <Text style={[font.body, { color: item.fromMe ? colors.white : colors.text }]}>{item.text}</Text>
          </View>
        )}
      />
      <SafeAreaView edges={['bottom']} style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 10, fontSize: 15 }}
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <Pressable onPress={send} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="send" size={18} color={colors.white} />
        </Pressable>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
