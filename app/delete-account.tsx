import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, Card, Field, Muted, Screen } from '../src/components/ui';
import { t } from '../src/i18n';
import { useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

/** The word to type to confirm, in either language. */
const CONFIRM_WORDS = ['DELETE', 'حذف'];

/** Account → Delete my account: what is deleted, type the word, confirm once more. */
export default function DeleteAccount() {
  const store = useStore();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const typed = CONFIRM_WORDS.includes(word.trim().toUpperCase()) || CONFIRM_WORDS.includes(word.trim());
  const hasPaidPlan = [store.photographer, store.studio].some((p) => p?.subscription.plan === 'paid');

  const run = async () => {
    setBusy(true);
    const ok = await store.deleteAccount();
    setBusy(false);
    if (!ok) return Alert.alert(t('delete_account.failed_title'), t('delete_account.failed_text'));
    Alert.alert(t('delete_account.done_title'), t('delete_account.done_text'));
    router.replace('/');
  };

  const confirm = () =>
    Alert.alert(t('delete_account.confirm_title'), t('delete_account.confirm_text'), [
      { text: t('safety.cancel'), style: 'cancel' },
      { text: t('delete_account.button'), style: 'destructive', onPress: () => void run() },
    ]);

  return (
    <Screen edges={[]}>
      <Text style={[font.h2, { marginBottom: spacing.sm }]}>{t('delete_account.title')}</Text>
      <Muted>{t('delete_account.intro')}</Muted>
      <Card style={{ marginTop: spacing.lg, gap: spacing.sm }}>
        {(['what_1', 'what_2', 'what_3', 'what_4', 'what_5'] as const).map((k) => (
          <Text key={k} style={font.body}>
            {'•  '}
            {t(`delete_account.${k}`)}
          </Text>
        ))}
      </Card>
      <Muted style={{ marginTop: spacing.md }}>{t('delete_account.kept')}</Muted>
      {hasPaidPlan ? (
        <View style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface }}>
          <Text style={[font.label, { color: colors.danger }]}>{t('delete_account.subscription_title')}</Text>
          <Muted>{t('delete_account.subscription_text')}</Muted>
        </View>
      ) : null}
      <View style={{ height: spacing.xl }} />
      <Field label={t('delete_account.type_label')} placeholder={t('delete_account.type_placeholder')} value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} />
      <Button title={t('delete_account.button')} icon="trash-outline" variant="danger" disabled={!typed} loading={busy} onPress={confirm} />
      <Button title={t('safety.cancel')} variant="ghost" style={{ marginTop: spacing.sm }} onPress={() => router.back()} />
    </Screen>
  );
}
