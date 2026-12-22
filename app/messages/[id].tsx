import { markRead } from '../../src/lib/readState';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Empty, Muted } from '../../src/components/ui';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { ReportSheet, useBlock } from '../../src/components/Safety';
import { colors, font, radius, spacing } from '../../src/theme';
import { contextLabel, isRTL, t } from '../../src/i18n';

export default function Thread() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { conversations, sendMessage, requests } = useStore();
  const [text, setText] = useState('');
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const block = useBlock();
  const listRef = useRef<FlatList>(null);
  const c = conversations.find((x) => x.id === id);
  // Opening (or getting a message while open) marks it read.
  const lastAt = c?.messages[c.messages.length - 1]?.at ?? 0;
  useEffect(() => {
    if (c) markRead(c.id, Math.max(Date.now(), lastAt));
  }, [c?.id, lastAt]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <Empty icon="chatbubbles-outline" title={t('messages_id.conversation_not_found')} />;
  const request = requests.find((r) => r.conversationId === c.id);

  const send = () => {
    if (!text.trim()) return;
    sendMessage(c.id, text.trim());
    setText('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  };

  const person: SafetyTarget = { kind: 'conversation', id: c.id, name: c.withName };
  const menu = () =>
    Alert.alert(c.withName, undefined, [
      { text: t('safety.report'), onPress: () => setReporting(person) },
      { text: t('safety.block'), style: 'destructive', onPress: () => block(person, [], () => router.back()) },
      { text: t('safety.cancel'), style: 'cancel' },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          title: c.withName,
          headerRight: () => (
            <Pressable accessibilityLabel={t('safety.chat_menu')} hitSlop={10} onPress={menu}>
              <Ionicons name="ellipsis-horizontal-circle-outline" size={24} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <ReportSheet target={reporting} onClose={() => setReporting(null)} afterBlock={() => router.back()} />
      <Pressable
        disabled={!request}
        onPress={() => request && router.push(`/requests/${request.id}`)}
        style={{ padding: spacing.md, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
      >
        {c.isCollaboration ? <Badge label={t('messages_id.collaboration_inquiry')} color={colors.goldText} /> : <Muted>{t('messages_id.started_from')}{' '}{contextLabel(c.context)}</Muted>}
        {request ? <Text style={[font.label, { color: colors.primary, marginStart: 'auto' }]}>{t('messages_id.view_request')}</Text> : null}
      </Pressable>
      <FlatList
        ref={listRef}
        data={c.messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => (
          <Pressable
            disabled={item.fromMe}
            accessibilityHint={item.fromMe ? undefined : t('safety.report_message_hint')}
            onLongPress={() => setReporting({ kind: 'message', id: item.id, name: c.withName })}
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
          </Pressable>
        )}
      />
      <SafeAreaView edges={['bottom']} style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('messages_id.write_a_message')}
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 10, fontSize: 15, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' }}
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <Pressable onPress={send} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="send" size={18} color={colors.white} style={isRTL ? { transform: [{ scaleX: -1 }] } : undefined} />
        </Pressable>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
