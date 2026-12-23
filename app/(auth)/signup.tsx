import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { Button, Chip, Field, Muted, PickerSheet, Screen, styles as ui } from '../../src/components/ui';
import { PASSWORD_MIN, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing, weight } from '../../src/theme';
import { t } from '../../src/i18n';
import { LanguageSwitch } from '../../src/components/LanguageSwitch';
import { CodeChannelPicker } from '../../src/components/CodeChannel';
import type { CodeChannel } from '../../src/store/AppStore';
import { phoneE164 } from '../../src/lib/contactFormat';
import { setSignupRoles } from '../../src/lib/signupRoles';
import { ROLE_OPTIONS, type RolePick } from './role';

export const COUNTRY_CODES = ['+961', '+1', '+33', '+44', '+49', '+61', '+966', '+971', '+974', '+965', '+20', '+962', '+90'] as const;

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export default function SignUp() {
  const { signUp, setPendingPassword } = useStore();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState<string>('+961');
  const [phone, setPhone] = useState('');
  const [picker, setPicker] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState<CodeChannel>('email');
  const [roles, setRolesPicked] = useState<RolePick[]>([]);
  const toggleRole = (r: RolePick) => setRolesPicked((s) => (s.includes(r) ? s.filter((x) => x !== r) : [...s, r]));

  const errors = {
    fullName: fullName.trim().length < 2 ? t('auth_signup.enter_full_name') : undefined,
    email: !emailOk(email) ? t('auth_signup.enter_valid_email') : undefined,
    phone: phone.replace(/\D/g, '').length < 6 || !phoneE164(code, phone) ? t('auth_signup.enter_valid_phone') : undefined,
    roles: roles.length === 0 ? t('auth_signup.choose_role') : undefined,
    password: password.length < PASSWORD_MIN ? t('auth_password.too_short', { n: PASSWORD_MIN }) : undefined,
    confirm: confirm !== password ? t('auth_password.no_match') : undefined,
  };
  const valid = !errors.fullName && !errors.email && !errors.phone && !errors.roles && !errors.password && !errors.confirm;

  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setPendingPassword(password);
    const res = await signUp({ fullName: fullName.trim(), email: email.trim().toLowerCase(), countryCode: code, phone: phone.trim() }, channel);
    setBusy(false);
    if (!res.ok) {
      setPendingPassword(null);
      if (res.exists)
        return Alert.alert(t('auth_signup.exists_title'), res.error, [
          { text: t('safety.cancel'), style: 'cancel' },
          { text: t('auth_signup.log_in'), onPress: () => router.replace({ pathname: '/login', params: { email: email.trim().toLowerCase() } }) },
        ]);
      return Alert.alert(t('auth_signup.code_not_sent'), res.error);
    }
    setSignupRoles(roles);
    router.replace('/verify');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <LanguageSwitch style={{ alignSelf: 'flex-end' }} />
        <View style={{ alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.xxl }}>
          <Image source={require('../../assets/logo.png')} style={{ width: 96, height: 110 }} resizeMode="contain" accessibilityLabel={t('auth_signup.snapspotter_logo')} />
          <Text style={[font.h2, { marginTop: spacing.md }]}>{t('auth_signup.snapspotter')}</Text>
          <Muted>{t('auth_signup.discover_places_to_shoot_in')}</Muted>
        </View>

        <Text style={[font.h1, { marginBottom: spacing.xl }]}>{t('auth_signup.create_your_account')}</Text>

        <Field label={t('auth_signup.full_name')} value={fullName} onChangeText={setFullName} autoComplete="name" placeholder={t('auth_signup.e_g_lea_haddad')} error={touched ? errors.fullName : undefined} />
        <Field
          label={t('auth_signup.email_address')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="you@example.com"
          error={touched ? errors.email : undefined}
        />

        <Field
          label={t('auth_login.password')}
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

        <Text style={[font.label, { marginBottom: 6 }]}>{t('auth_signup.phone_number')}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Pressable onPress={() => setPicker(true)} style={[ui.input, { justifyContent: 'center', borderRadius: radius.md, height: 50 }]}>
            <Text style={font.body}>{code} ▾</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Field
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="70 123 456"
              error={touched ? errors.phone : undefined}
            />
          </View>
        </View>

        <Text style={[font.label, { marginTop: spacing.sm, marginBottom: 6 }]}>{t('auth_signup.i_am')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {ROLE_OPTIONS.map((o) => (
            <Chip
              key={o.role}
              icon={o.icon}
              label={o.role === 'explorer' ? t('auth_signup.role_explorer') : o.title}
              selected={roles.includes(o.role)}
              onPress={() => toggleRole(o.role)}
            />
          ))}
        </View>
        {touched && errors.roles ? <Text style={[font.small, { color: colors.danger, marginTop: 4 }]}>{errors.roles}</Text> : null}
        <View style={{ height: spacing.md }} />

        <CodeChannelPicker value={channel} onChange={setChannel} />

        <Button title={busy ? t('auth_signup.sending_code') : t('auth_signup.create_account')} disabled={busy} onPress={submit} style={{ marginTop: spacing.sm }} />
        <Muted style={{ marginTop: spacing.md, textAlign: 'center' }}>
          {t('legal.agree')}{' '}
          <Text style={{ color: colors.primary }} onPress={() => router.push('/legal/terms')}>
            {t('legal.terms')}
          </Text>
          {t('legal.and')}
          <Text style={{ color: colors.primary }} onPress={() => router.push('/legal/privacy')}>
            {t('legal.privacy')}
          </Text>
          .
        </Muted>
        <Pressable onPress={() => router.push('/login')} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
          <Text style={font.body}>
            {t('auth_signup.already_have_an_account')}{' '}<Text style={{ color: colors.primary, ...weight('700') }}>{t('auth_signup.log_in')}</Text>
          </Text>
        </Pressable>

        <PickerSheet
          visible={picker}
          title={t('auth_signup.country_code')}
          options={COUNTRY_CODES}
          onPick={(v) => v && setCode(v)}
          onClose={() => setPicker(false)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
