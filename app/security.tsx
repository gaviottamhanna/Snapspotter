import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Field, ListItem, Muted, Screen, Section } from '../src/components/ui';
import { t } from '../src/i18n';
import { isReviewEmail } from '../src/lib/review';
import { PASSWORD_MIN, useStore } from '../src/store/AppStore';
import { colors, spacing } from '../src/theme';

/**
 * Password & security (owner, 22 Dec 2026: "metel instagram for password reset and recovery").
 * Change the password, reset it by an emailed code, and see the recovery email and phone.
 */
export default function Security() {
  const store = useStore();
  const user = store.user;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const phoneOk = useQuery({ queryKey: ['phone-verified', user?.email], queryFn: () => store.phoneVerified() });
  if (!user) return null;
  const review = isReviewEmail(user.email);

  const errors = {
    password: password.length < PASSWORD_MIN ? t('auth_password.too_short', { n: PASSWORD_MIN }) : undefined,
    confirm: confirm !== password ? t('auth_password.no_match') : undefined,
  };

  const save = async () => {
    setTouched(true);
    if (errors.password || errors.confirm) return;
    if (review) return Alert.alert(t('auth_password.review_account'));
    setBusy(true);
    const res = await store.changePassword(password);
    setBusy(false);
    if (!res.ok) {
      // Some accounts must confirm by email first: offer the emailed code instead.
      return Alert.alert(t('security.not_changed'), t('security.use_email'), [
        { text: t('tabs_account.cancel'), style: 'cancel' },
        { text: t('security.reset_by_email'), onPress: () => router.push({ pathname: '/forgot', params: { email: user.email } }) },
      ]);
    }
    setPassword('');
    setConfirm('');
    setTouched(false);
    Alert.alert(t('security.changed'));
  };

  const phone = user.phone ? `${user.countryCode ?? ''} ${user.phone}`.trim() : '';

  return (
    <Screen>
      <Section title={t('security.change_title')}>
        <Card style={{ gap: spacing.sm }}>
          <Field label={t('auth_password.new_password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" error={touched ? errors.password : undefined} />
          <Muted>{t('auth_password.hint', { n: PASSWORD_MIN })}</Muted>
          <Field label={t('auth_password.confirm')} value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" error={touched ? errors.confirm : undefined} />
          <Button title={t('security.save_password')} onPress={save} loading={busy} />
        </Card>
        <ListItem icon="mail-outline" title={t('security.reset_by_email')} subtitle={t('security.reset_text')} onPress={() => router.push({ pathname: '/forgot', params: { email: user.email } })} />
      </Section>

      <Section title={t('security.recovery_title')}>
        <Muted>{t('security.recovery_text')}</Muted>
        <ListItem icon="at-outline" title={t('security.recovery_email')} subtitle={user.email} />
        <ListItem
          icon="call-outline"
          title={t('security.recovery_phone')}
          subtitle={phone ? `${phone} · ${phoneOk.data ? t('security.confirmed') : t('security.not_confirmed')}` : t('security.no_phone')}
        />
        <Muted style={{ color: colors.textMuted }}>{t('security.edit_hint')}</Muted>
      </Section>
    </Screen>
  );
}
