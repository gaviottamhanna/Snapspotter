import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { Button, Field, Screen, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

export default function Login() {
  const { logIn } = useStore();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Screen>
      <Title sub="We'll send a code to your email to log you in.">Welcome back</Title>
      <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
      <Button
        title={busy ? 'Sending code…' : 'Log in'}
        disabled={!ok || busy}
        onPress={async () => {
          setBusy(true);
          const res = await logIn(email.trim().toLowerCase());
          setBusy(false);
          if (!res.ok) Alert.alert('Could not log in', res.error);
        }}
      />
      <Pressable onPress={() => router.replace('/signup')} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
        <Text style={font.body}>
          New to SnapSpotter? <Text style={{ color: colors.primary, fontWeight: '700' }}>Create account</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}
