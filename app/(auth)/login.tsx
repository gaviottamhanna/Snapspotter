import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Button, Field, Screen, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

export default function Login() {
  const { logIn } = useStore();
  const [email, setEmail] = useState('');
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Screen>
      <Title sub="We'll send a code to your email to log you in.">Welcome back</Title>
      <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
      <Button title="Log in" disabled={!ok} onPress={() => logIn(email.trim())} />
      <Pressable onPress={() => router.replace('/signup')} style={{ marginTop: spacing.xl, alignItems: 'center' }}>
        <Text style={font.body}>
          New to SnapSpotter? <Text style={{ color: colors.primary, fontWeight: '700' }}>Create account</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}
