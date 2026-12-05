import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { t } from '../i18n';
import * as remote from '../lib/remote';
import { colors, font, spacing } from '../theme';
import { Button, Card, Muted } from './ui';

/**
 * On pages an admin made before the owner joined (PLAN.md Section 9 "Pre-filled pages"):
 * "This is my business – claim this page". Opens the claim screen: confirm phone, verify ID, admin approves.
 */
export function ClaimThisPage({ kind, id }: { kind: 'photographer' | 'studio' | 'place'; id: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Card style={{ marginTop: spacing.lg, gap: spacing.xs, borderColor: colors.gold, borderWidth: 1 }}>
      <Text style={font.h3}>{t('claim_button.title')}</Text>
      <Muted>{t('claim_button.text')}</Muted>
      <Button
        small
        variant="secondary"
        icon="key-outline"
        title={t('claim_button.button')}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            const code = await remote.claimCodeForPage(kind, id);
            router.push(`/claim/${code}`);
          } catch (e) {
            Alert.alert(t('claim_button.unavailable'), /NOT_CLAIMABLE/.test(String((e as Error)?.message)) ? t('claim.ALREADY_CLAIMED') : (e as Error)?.message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </Card>
  );
}
