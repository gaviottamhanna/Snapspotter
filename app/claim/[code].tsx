import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Body, Button, Card, Empty, Field, Muted, PickerSheet, Row, Screen, styles as ui, latinDigits } from '../../src/components/ui';
import * as remote from '../../src/lib/remote';
import { DEMO_CODE, backendEnabled, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { COUNTRY_CODES } from '../(auth)/signup';
import { t } from '../../src/i18n';

/** Step 1 of a claim: confirm a phone number with a code (people who signed up by email). */
function PhoneStep({ done, onDone }: { done: boolean; onDone: () => void }) {
  const store = useStore();
  const [cc, setCc] = useState(store.user?.countryCode || '+961');
  const [phone, setPhone] = useState(store.user?.phone ?? '');
  const [picker, setPicker] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  if (done) return <StepDone text={t('claim.phone_done')} />;
  return (
    <Card style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <Text style={font.h3}>{t('claim.step_phone')}</Text>
      <Muted>{t('claim.step_phone_text')}</Muted>
      {!sent ? (
        <>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable onPress={() => setPicker(true)} style={[ui.input, { justifyContent: 'center', borderRadius: radius.md, height: 50 }]}>
              <Text style={font.body}>{cc} ▾</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Field value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="70 123 456" />
            </View>
          </View>
          <Button
            small
            title={t('claim.send_code')}
            loading={busy}
            onPress={async () => {
              setBusy(true);
              const res = await store.startPhoneCheck(cc, phone);
              setBusy(false);
              if (!res.ok) return Alert.alert(t('claim.code_not_sent'), res.error);
              setSent(true);
            }}
          />
        </>
      ) : (
        <>
          <TextInput
            value={code}
            onChangeText={(v) => setCode(latinDigits(v).replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            placeholder="••••••"
            accessibilityLabel={t('claim.code_label')}
            style={[ui.input, { fontSize: 24, letterSpacing: 10, textAlign: 'center' }]}
          />
          {!backendEnabled ? <Muted>{t('auth_verify.demo_code')} {DEMO_CODE}</Muted> : null}
          <Button
            small
            title={t('claim.confirm_code')}
            disabled={code.length !== 6}
            loading={busy}
            onPress={async () => {
              setBusy(true);
              const ok = await store.confirmPhoneCheck(code);
              setBusy(false);
              if (!ok) return Alert.alert(t('auth_verify.wrong_code'));
              onDone();
            }}
          />
          <Button small variant="ghost" title={t('auth_verify.wrong_number_change_it')} onPress={() => setSent(false)} />
        </>
      )}
      <PickerSheet visible={picker} title={t('auth_signup.country_code')} options={COUNTRY_CODES} onPick={(v) => v && setCc(v)} onClose={() => setPicker(false)} />
    </Card>
  );
}

function StepDone({ text }: { text: string }) {
  return (
    <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <Ionicons name="checkmark-circle" size={22} color={colors.success} />
      <Text style={[font.body, { flex: 1 }]}>{text}</Text>
    </Row>
  );
}

/** Opened from an invite link (snapspotter://claim/<code> or snapspotter.app/claim/<code>). */
export default function Claim() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [invite, setInvite] = useState<Awaited<ReturnType<typeof remote.openInvite>> | 'loading'>('loading');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const store = useStore();
  const qc = useQueryClient();
  const phone = useQuery({ queryKey: ['phone-verified', store.user?.email], queryFn: () => store.phoneVerified() });
  const idStatus = store.verification.status;

  useEffect(() => {
    if (!backendEnabled || !code) return setInvite(null);
    remote
      .openInvite(code)
      .then(setInvite)
      .catch(() => setInvite(null));
  }, [code]);

  if (invite === 'loading') return <Empty icon="hourglass-outline" title={t('claim.loading')} />;
  if (!invite) return <Empty icon="link-outline" title={t('claim.not_found')} />;
  const pageHref = invite.kind === 'place' ? `/place/${invite.id}` : `/${invite.kind}/${invite.id}`;
  if (invite.claimed) {
    return <Empty icon="checkmark-circle-outline" title={t('claim.already')} action={<Button title={t('claim.view_page')} onPress={() => router.replace(pageHref as never)} />} />;
  }
  if (sent) {
    return (
      <Empty
        icon="paper-plane-outline"
        title={t('claim.sent')}
        text={t('claim.sent_text')}
        action={idStatus !== 'verified' && idStatus !== 'pending' ? <Button title={t('claim.verify_id')} onPress={() => router.replace('/verify-id')} /> : undefined}
      />
    );
  }

  const claim = async () => {
    setSending(true);
    const res = await remote.requestClaim(code!);
    setSending(false);
    if (res.ok) return setSent(true);
    const known = ['ALREADY_CLAIMED', 'CLAIM_PENDING', 'HAS_PAGE', 'SIGN_IN_REQUIRED', 'ACCOUNT_SUSPENDED', 'INVITE_NOT_FOUND', 'PHONE_NOT_VERIFIED'];
    Alert.alert(t('claim.failed'), known.includes(res.error) ? t(`claim.${res.error}`) : res.error);
  };

  return (
    <Screen>
      <Text style={[font.h1, { marginBottom: spacing.md }]}>{t('claim.title')}</Text>
      <Body>{t('claim.intro', { name: invite.name })}</Body>
      <Muted style={{ marginTop: spacing.md }}>{t('claim.steps_all')}</Muted>

      <PhoneStep done={!!phone.data} onDone={() => void qc.invalidateQueries({ queryKey: ['phone-verified'] })} />
      {idStatus === 'verified' ? (
        <StepDone text={t('claim.id_done')} />
      ) : (
        <Card style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <Text style={font.h3}>{t('claim.step_id')}</Text>
          <Muted>{idStatus === 'pending' ? t('claim.id_pending') : t('claim.step_id_text')}</Muted>
          {idStatus !== 'pending' ? <Button small variant="secondary" title={t('claim.verify_id')} onPress={() => router.push('/verify-id')} /> : null}
        </Card>
      )}

      <Button title={t('claim.button')} style={{ marginTop: spacing.xl }} loading={sending} disabled={sending || !phone.data} onPress={claim} />
      {!phone.data ? <Muted style={{ marginTop: spacing.xs, textAlign: 'center' }}>{t('claim.phone_first')}</Muted> : null}
      <Button title={t('claim.view_page')} variant="ghost" style={{ marginTop: spacing.sm }} onPress={() => router.push(pageHref as never)} />
    </Screen>
  );
}
