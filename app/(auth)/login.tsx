import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { LanguageSwitch } from '../../src/components/LanguageSwitch';
import { Button, Field, PickerSheet, Screen, Title, styles as ui } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { phoneE164 } from '../../src/lib/contactFormat';
import { backendEnabled, useStore, type CodeChannel } from '../../src/store/AppStore';
import { colors, font, radius, spacing, weight } from '../../src/theme';
import { COUNTRY_CODES } from './signup';

/** Log in with email and password (owner, 21 Dec 2026), or with a code by SMS or WhatsApp. "Forgot password" sends an email code. */
export default function Login() {
  const { logIn, logInWithPassword } = useStore();
  const [password, setPassword] = useState('');
  const [channel] = useState<CodeChannel>('email');
  // Coming from Sign up with an email that already has an account (owner, 23 Dec 2026).
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [code, setCode] = useState('+961');
  const [phone, setPhone] = useState('');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const ok = channel === 'email' ? emailOk && password.length > 0 : !!phoneE164(code, phone);

  const submit = async () => {
    setBusy(true);
    if (channel === 'email' && backendEnabled) {
      const res = await logInWithPassword(email, password);
      setBusy(false);
      if (!res.ok) return Alert.alert(t('auth_login.could_not_log_in'), res.error);
      return;
    }
    const res = await logIn(channel === 'email' ? email.trim().toLowerCase() : { channel, countryCode: code, phone: phone.trim() });
    setBusy(false);
    if (!res.ok) return Alert.alert(t('auth_login.could_not_log_in'), res.error);
    // Demo mode signs straight in; with a server, the code screen comes next.
    if (backendEnabled) router.push('/verify');
  };

  return (
    <Screen>
      <LanguageSwitch style={{ alignSelf: 'flex-end', marginBottom: spacing.md }} />
      <Title sub={channel === 'email' ? t('auth_login.with_password') : t('auth_login.we_ll_send_a_code_any')}>{t('auth_login.welcome_back')}</Title>
      {/* Log in is by email and password now (owner, 22 Dec 2026); WhatsApp codes stay for sign-up. */}
      {channel === 'email' ? (
        <>
          <Field label={t('auth_login.email_address')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
          <Field label={t('auth_login.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" />
          <Pressable onPress={() => router.push({ pathname: '/forgot', params: { email: email.trim() } })} style={{ alignSelf: 'flex-end', marginTop: -spacing.xs, marginBottom: spacing.md }}>
            <Text style={[font.label, { color: colors.primary }]}>{t('auth_login.forgot_password')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={[font.label, { marginBottom: 6 }]}>{t('auth_signup.phone_number')}</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable onPress={() => setPicker(true)} style={[ui.input, { justifyContent: 'center', borderRadius: radius.md, height: 50 }]}>
              <Text style={font.body}>{code} ▾</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Field value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="70 123 456" />
            </View>
          </View>
        </>
      )}
      <Button title={busy ? (channel === 'email' ? t('auth_login.logging_in') : t('auth_login.sending_code')) : t('auth_login.log_in')} disabled={!ok || busy} onPress={submit} />
      <Pressable onPress={() => router.replace('/signup')} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
        <Text style={font.body}>
          {t('auth_login.new_to_snapspotter')}{' '}<Text style={{ color: colors.primary, ...weight('700') }}>{t('auth_login.create_account')}</Text>
        </Text>
      </Pressable>
      <PickerSheet visible={picker} title={t('auth_signup.country_code')} options={COUNTRY_CODES} onPick={(v) => v && setCode(v)} onClose={() => setPicker(false)} />
    </Screen>
  );
}
