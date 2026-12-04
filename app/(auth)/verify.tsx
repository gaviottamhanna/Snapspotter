import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Body, Button, Field, Muted, Screen, Title, styles as ui } from '../../src/components/ui';
import { DEMO_CODE, useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

export default function Verify() {
  const { user, verify, changeEmail } = useStore();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [cooldown, setCooldown] = useState(30);
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState(user?.email ?? '');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = () => {
    if (!verify(code)) setError('That code is not correct. Please try again.');
  };

  return (
    <Screen>
      <Title>Verify your account</Title>
      {editing ? (
        <>
          <Field label="Email address" value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" keyboardType="email-address" />
          <Button
            title="Save and send new code"
            onPress={() => {
              changeEmail(newEmail.trim());
              setEditing(false);
              setCooldown(30);
            }}
          />
        </>
      ) : (
        <>
          <Body>
            We sent a 6-digit code to <Text style={{ fontWeight: '700' }}>{user?.email}</Text>.
          </Body>
          <Pressable onPress={() => setEditing(true)}>
            <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>Wrong email? Change it</Text>
          </Pressable>

          <TextInput
            value={code}
            onChangeText={(t) => {
              setCode(t.replace(/\D/g, '').slice(0, 6));
              setError(undefined);
            }}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            placeholder="••••••"
            style={[ui.input, { fontSize: 28, letterSpacing: 12, textAlign: 'center', marginTop: spacing.xl }]}
          />
          {error ? <Text style={[font.small, { color: colors.danger, marginTop: 6 }]}>{error}</Text> : null}
          {__DEV__ ? <Muted style={{ marginTop: 6 }}>Demo code: {DEMO_CODE}</Muted> : null}

          <Button title="Verify" disabled={code.length !== 6} onPress={submit} style={{ marginTop: spacing.xl }} />
          <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
            <Pressable
              disabled={cooldown > 0}
              onPress={() => {
                setCooldown(30);
                Alert.alert('Code sent', `A new code was sent to ${user?.email}.`);
              }}
            >
              <Text style={[font.label, { color: cooldown > 0 ? colors.textMuted : colors.primary }]}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </Screen>
  );
}
