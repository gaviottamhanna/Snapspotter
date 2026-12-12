import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Body, Button, Field, Muted, Screen, Title, styles as ui, latinDigits } from '../../src/components/ui';
import { DEMO_CODE, backendEnabled, useStore } from '../../src/store/AppStore';
import { colors, font, spacing, weight } from '../../src/theme';
import { t } from '../../src/i18n';
import { REVIEW_CODE_LENGTH, isReviewEmail } from '../../src/lib/review';

export default function Verify() {
  const { user, verify, changeEmail, resendCode, codeSentTo } = useStore();
  const sent = codeSentTo();
  const byPhone = !!sent && sent.channel !== 'email';
  const to = sent?.to ?? user?.email ?? '';
  const codeLength = !byPhone && isReviewEmail(to) ? REVIEW_CODE_LENGTH : 6;
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [cooldown, setCooldown] = useState(60);
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState(user?.email ?? '');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async () => {
    setBusy(true);
    const ok = await verify(code).catch(() => false);
    setBusy(false);
    if (!ok) setError(t('auth_verify.wrong_code'));
  };

  return (
    <Screen>
      <Title>{t('auth_verify.verify_your_account')}</Title>
      {editing ? (
        <>
          <Field label={t('auth_verify.email_address')} value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" keyboardType="email-address" />
          <Button
            title={t('auth_verify.save_and_send_new_code')}
            onPress={async () => {
              const res = await changeEmail(newEmail.trim());
              if (!res.ok) return Alert.alert(t('auth_verify.code_not_sent'), res.error);
              setEditing(false);
              setCooldown(60);
            }}
          />
        </>
      ) : (
        <>
          <Body>
            {t(`auth_verify.sent_by_${sent?.channel ?? 'email'}`)}{' '}
            <Text style={{ ...weight('700'), writingDirection: 'ltr' }}>{to}</Text>.
          </Body>
          {/* A phone number is changed on the screen it was typed on (sign-up or log-in). */}
          <Pressable onPress={() => (byPhone ? (router.canGoBack() ? router.back() : router.replace('/login')) : setEditing(true))}>
            <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{byPhone ? t('auth_verify.wrong_number_change_it') : t('auth_verify.wrong_email_change_it')}</Text>
          </Pressable>

          <TextInput
            value={code}
            onChangeText={(t) => {
              setCode(latinDigits(t).replace(/\D/g, '').slice(0, codeLength));
              setError(undefined);
            }}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            placeholder="••••••"
            style={[ui.input, { fontSize: 28, letterSpacing: 12, textAlign: 'center', marginTop: spacing.xl }]}
          />
          {error ? <Text style={[font.small, { color: colors.danger, marginTop: 6 }]}>{error}</Text> : null}
          {!backendEnabled ? <Muted style={{ marginTop: 6 }}>{t('auth_verify.demo_code')}{' '}{DEMO_CODE}</Muted> : null}

          <Button title={busy ? t('auth_verify.checking') : t('auth_verify.verify')} disabled={code.length !== codeLength || busy} onPress={submit} style={{ marginTop: spacing.xl }} />
          <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
            <Pressable
              disabled={cooldown > 0}
              onPress={async () => {
                setCooldown(60);
                const res = await resendCode();
                if (res.ok) Alert.alert(t('auth_verify.code_sent'), t('auth_verify.a_new_code_was_sent', { email: to }));
                else Alert.alert(t('auth_verify.code_not_sent'), res.error);
              }}
            >
              <Text style={[font.label, { color: cooldown > 0 ? colors.textMuted : colors.primary }]}>
                {cooldown > 0 ? t('auth_verify.resend_code_in_s', { cooldown: cooldown }) : t('auth_verify.resend_code')}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </Screen>
  );
}
