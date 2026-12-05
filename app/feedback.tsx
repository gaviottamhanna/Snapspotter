import * as Application from 'expo-application';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { Button, ChipSelect, Field, Muted, Screen } from '../src/components/ui';
import { language, t } from '../src/i18n';
import type { FeedbackKind } from '../src/lib/remote';
import { config } from '../src/lib/config';
import { useStore } from '../src/store/AppStore';
import { spacing } from '../src/theme';

const KINDS = ['bug', 'idea', 'other'] as const;

/** Version and phone type, sent with the message so a bug can be found. */
export const deviceInfo = () => ({
  appVersion: `${Application.nativeApplicationVersion ?? '?'} (${Application.nativeBuildVersion ?? '?'})`,
  platform: `${Platform.OS} ${String(Platform.Version)}`,
  language,
});

/** Account → Send feedback / report a bug (PLAN.md Section 9 "Reliability"). */
export default function Feedback() {
  const store = useStore();
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const info = deviceInfo();

  const send = async () => {
    setBusy(true);
    const res = await store.sendFeedback({ kind, message, ...info });
    setBusy(false);
    if (!res.ok) {
      // Can't save it (signed out, offline…): offer email instead, with the text ready.
      return Alert.alert(t('feedback.not_sent'), res.error, [
        { text: t('safety.cancel'), style: 'cancel' },
        {
          text: t('feedback.by_email'),
          onPress: () =>
            void Linking.openURL(
              `mailto:${config.supportEmail}?subject=${encodeURIComponent(`SnapSpotter ${t(`feedback.${kind}`)}`)}&body=${encodeURIComponent(`${message}\n\n${info.appVersion} · ${info.platform}`)}`,
            ),
        },
      ]);
    }
    Alert.alert(t('feedback.thanks'), t('feedback.thanks_text'));
    router.back();
  };

  return (
    <Screen>
      <Muted style={{ marginBottom: spacing.md }}>{t('feedback.intro')}</Muted>
      <ChipSelect options={KINDS} value={kind} allowNone={false} onChange={(k: FeedbackKind | null) => k && setKind(k)} labelOf={(k) => t(`feedback.${k}`)} />
      <Field
        label={t(kind === 'bug' ? 'feedback.what_happened' : 'feedback.your_message')}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
        placeholder={t(kind === 'bug' ? 'feedback.bug_hint' : 'feedback.idea_hint')}
        style={{ minHeight: 140, textAlignVertical: 'top', marginTop: spacing.md }}
      />
      <Muted>{t('feedback.sent_with', { version: info.appVersion, platform: info.platform })}</Muted>
      <Button title={t('feedback.send')} icon="send-outline" loading={busy} disabled={busy || message.trim().length < 3} onPress={send} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
