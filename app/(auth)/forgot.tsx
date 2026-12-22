import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { Button, Field, Screen, Title } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { isReviewEmail } from '../../src/lib/review';
import { PASSWORD_MIN, backendEnabled, useStore } from '../../src/store/AppStore';
import { colors, font, spacing, weight } from '../../src/theme';

/**
 * Forgot password, or first time with a password (owner, 21 Dec 2026): the person chooses a new
 * password, a 6-digit code goes to their email, and the password is saved once the code is right.
 */
export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const { logIn, setPendingPassword } = useStore();
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = {
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? t('auth_signup.enter_valid_email') : undefined,
    password: password.length < PASSWORD_MIN ? t('auth_password.too_short', { n: PASSWORD_MIN }) : undefined,
    confirm: confirm !== password ? t('auth_password.no_match') : undefined,
  };
  const valid = !errors.email && !errors.password && !errors.confirm;

  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    const to = email.trim().toLowerCase();
    if (isReviewEmail(to)) return Alert.alert(t('auth_password.review_account'));
    setBusy(true);
    setPendingPassword(password);
    const res = await logIn(to);
    setBusy(false);
    if (!res.ok) {
      setPendingPassword(null);
      return Alert.alert(t('auth_verify.code_not_sent'), res.error);
    }
    if (backendEnabled) router.replace('/verify');
  };

  return (
    <Screen>
      <Title sub={t('auth_password.forgot_sub')}>{t('auth_password.forgot_title')}</Title>
      <Field
        label={t('auth_login.email_address')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        placeholder="you@example.com"
        error={touched ? errors.email : undefined}
      />
      <Field
        label={t('auth_password.new_password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        hint={t('auth_password.hint', { n: PASSWORD_MIN })}
        error={touched ? errors.password : undefined}
      />
      <Field
        label={t('auth_password.confirm')}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        error={touched ? errors.confirm : undefined}
      />
      <Button title={busy ? t('auth_login.sending_code') : t('auth_password.send_code')} disabled={busy} onPress={submit} />
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
        <Text style={[font.body, { color: colors.primary, ...weight('700') }]}>{t('auth_password.back_to_login')}</Text>
      </Pressable>
    </Screen>
  );
}
