import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { Button, Field, Muted, PickerSheet, Screen, styles as ui } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export const COUNTRY_CODES = ['+961', '+1', '+33', '+44', '+49', '+61', '+966', '+971', '+974', '+965', '+20', '+962', '+90'] as const;

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export default function SignUp() {
  const { signUp } = useStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState<string>('+961');
  const [phone, setPhone] = useState('');
  const [picker, setPicker] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = {
    fullName: fullName.trim().length < 2 ? 'Enter your full name' : undefined,
    email: !emailOk(email) ? 'Enter a valid email address' : undefined,
    phone: phone.replace(/\D/g, '').length < 6 ? 'Enter a valid phone number' : undefined,
  };
  const valid = !errors.fullName && !errors.email && !errors.phone;

  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    const res = await signUp({ fullName: fullName.trim(), email: email.trim().toLowerCase(), countryCode: code, phone: phone.trim() });
    setBusy(false);
    if (!res.ok) return Alert.alert('Code not sent', res.error);
    router.replace('/verify');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', marginVertical: spacing.xxl }}>
          <Image source={require('../../assets/logo.png')} style={{ width: 96, height: 110 }} resizeMode="contain" accessibilityLabel="SnapSpotter logo" />
          <Text style={[font.h2, { marginTop: spacing.md }]}>SnapSpotter</Text>
          <Muted>Discover places to shoot in Lebanon</Muted>
        </View>

        <Text style={[font.h1, { marginBottom: spacing.xl }]}>Create your account</Text>

        <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" placeholder="e.g. Lea Haddad" error={touched ? errors.fullName : undefined} />
        <Field
          label="Email address"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="you@example.com"
          error={touched ? errors.email : undefined}
        />

        <Text style={[font.label, { marginBottom: 6 }]}>Phone number</Text>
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

        <Button title={busy ? 'Sending code…' : 'Create account'} disabled={busy} onPress={submit} style={{ marginTop: spacing.sm }} />
        <Pressable onPress={() => router.push('/login')} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
          <Text style={font.body}>
            Already have an account? <Text style={{ color: colors.primary, fontWeight: '700' }}>Log in</Text>
          </Text>
        </Pressable>

        <PickerSheet
          visible={picker}
          title="Country code"
          options={COUNTRY_CODES}
          onPick={(v) => v && setCode(v)}
          onClose={() => setPicker(false)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
