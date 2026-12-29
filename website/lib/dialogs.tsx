/**
 * Pop-up questions and messages. The app calls Alert.alert in many places; browsers have no such
 * thing (React Native for web ignores it), so here every call opens a dialog. Share.share falls back to copying.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, Share, Text, View, type AlertButton } from 'react-native';
import { router } from 'expo-router';
import { t } from '@/i18n';
import { colors, font, radius, spacing } from '@/theme';
import { rememberPage } from './layout';
import { say } from './strings';

type Dialog = { id: number; title: string; message?: string; buttons: AlertButton[] };
let show: ((d: Dialog) => void) | null = null;
let waiting: Dialog[] = [];
let ids = 0;

export function goLogin() {
  rememberPage(location.pathname + location.search);
  router.push('/login');
}

Alert.alert = (title, message, buttons) => {
  const signIn = message === t('c_contact.sign_in_required') || message === t('safety.error_sign_in_required');
  const d: Dialog = {
    id: ++ids,
    title: title ?? '',
    message: message ?? undefined,
    buttons: signIn
      ? [{ text: t('safety.cancel'), style: 'cancel' }, { text: say('log_in'), onPress: goLogin }]
      : buttons?.length ? buttons : [{ text: say('ok') }],
  };
  if (show) show(d);
  else waiting.push(d);
};

Share.share = async (content) => {
  const { message, url } = content as { message?: string; url?: string };
  const text = [message, url].filter(Boolean).join('\n');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      return { action: 'sharedAction', activityType: undefined };
    } catch {
      return { action: 'dismissedAction', activityType: undefined }; // the person closed the share menu
    }
  }
  const link = /https?:\/\/\S+/.exec(text)?.[0] ?? text;
  await navigator.clipboard.writeText(link);
  Alert.alert(say('copied'), say('copied_text'));
  return { action: 'sharedAction', activityType: undefined };
};

export function Dialogs() {
  const [list, setList] = useState<Dialog[]>([]);
  const d = list[0];
  const last = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    show = (x) => setList((l) => [...l, x]);
    if (waiting.length) setList(waiting);
    waiting = [];
    return () => {
      show = null;
    };
  }, []);
  useEffect(() => {
    if (d) setTimeout(() => (last.current as unknown as HTMLElement | null)?.focus?.(), 60);
  }, [d]);
  if (!d) return null;
  const pick = (b?: AlertButton) => {
    setList((l) => l.slice(1));
    b?.onPress?.();
  };
  const cancel = d.buttons.find((b) => b.style === 'cancel') ?? (d.buttons.length === 1 ? d.buttons[0] : undefined);
  const stacked = d.buttons.length > 2;
  return (
    <Modal key={d.id} transparent visible animationType="fade" onRequestClose={() => cancel && pick(cancel)}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
        <View role="alertdialog" aria-label={d.title} style={{ width: '100%', maxWidth: 400, backgroundColor: colors.background, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm }}>
          <Text style={[font.h3, { color: colors.text }]}>{d.title}</Text>
          {d.message ? <Text style={[font.body, { color: colors.textMuted, lineHeight: 22 }]}>{d.message}</Text> : null}
          <View style={{ flexDirection: stacked ? 'column' : 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.md }}>
            {d.buttons.map((b, i) => {
              const plain = b.style === 'cancel' && d.buttons.length > 1;
              return (
                <Pressable
                  key={i}
                  ref={i === d.buttons.length - 1 ? last : undefined}
                  role="button"
                  onPress={() => pick(b)}
                  style={{ paddingVertical: 11, paddingHorizontal: spacing.lg, borderRadius: radius.md, alignItems: 'center', backgroundColor: plain ? colors.surface : b.style === 'destructive' ? colors.danger : colors.primary }}
                >
                  <Text style={[font.label, { fontSize: 15, color: plain ? colors.text : colors.white }]}>{b.text}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
