import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { Body, Button, Empty, Muted, Screen } from '../../src/components/ui';
import * as remote from '../../src/lib/remote';
import { backendEnabled } from '../../src/store/AppStore';
import { font, spacing } from '../../src/theme';
import { t } from '../../src/i18n';

/** Opened from an invite link (snapspotter://claim/<code> or snapspotter.app/claim/<code>). */
export default function Claim() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [invite, setInvite] = useState<Awaited<ReturnType<typeof remote.openInvite>> | 'loading'>('loading');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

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
        action={invite.kind !== 'place' ? <Button title={t('claim.verify_id')} onPress={() => router.replace('/verify-id' as never)} /> : undefined}
      />
    );
  }

  const claim = async () => {
    setSending(true);
    const res = await remote.requestClaim(code!);
    setSending(false);
    if (res.ok) return setSent(true);
    const known = ['ALREADY_CLAIMED', 'CLAIM_PENDING', 'HAS_PAGE', 'SIGN_IN_REQUIRED', 'ACCOUNT_SUSPENDED', 'INVITE_NOT_FOUND'];
    Alert.alert(t('claim.failed'), known.includes(res.error) ? t(`claim.${res.error}`) : res.error);
  };

  return (
    <Screen>
      <Text style={[font.h1, { marginBottom: spacing.md }]}>{t('claim.title')}</Text>
      <Body>{t('claim.intro', { name: invite.name })}</Body>
      <Muted style={{ marginTop: spacing.md }}>{t('claim.steps')}</Muted>
      <Button title={t('claim.button')} style={{ marginTop: spacing.xl }} loading={sending} disabled={sending} onPress={claim} />
      <Button title={t('claim.view_page')} variant="ghost" style={{ marginTop: spacing.sm }} onPress={() => router.push(pageHref as never)} />
    </Screen>
  );
}
