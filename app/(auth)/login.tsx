import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { Button, Field, Screen, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing, weight } from '../../src/theme';
import { t } from '../../src/i18n';
import { LanguageSwitch } from '../../src/components/LanguageSwitch';

export default function Login() {
  const { logIn } = useStore();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Screen>
      <LanguageSwitch style={{ alignSelf: 'flex-end', marginBottom: spacing.md }} />
      <Title sub={t('auth_login.we_ll_send_a_code')}>{t('auth_login.welcome_back')}</Title>
      <Field label={t('auth_login.email_address')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
      <Button
        title={busy ? t('auth_login.sending_code') : t('auth_login.log_in')}
        disabled={!ok || busy}
        onPress={async () => {
          setBusy(true);
          const res = await logIn(email.trim().toLowerCase());
          setBusy(false);
          if (!res.ok) Alert.alert(t('auth_login.could_not_log_in'), res.error);
        }}
      />
      <Pressable onPress={() => router.replace('/signup')} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
        <Text style={font.body}>
          {t('auth_login.new_to_snapspotter')}{' '}<Text style={{ color: colors.primary, ...weight('700') }}>{t('auth_login.create_account')}</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}
