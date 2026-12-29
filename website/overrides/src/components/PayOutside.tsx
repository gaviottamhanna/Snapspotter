import React from 'react';
import { Button, Card, Muted } from '@/components/ui';
import { colors, spacing } from '@/theme';
import { Linking } from 'react-native';
import { PLAY_URL } from '../../../lib/links';
import { say } from '../../../lib/strings';

export { useAskSnapSpotter } from '../../../../src/components/PayOutside';

/** Plans are bought in the phone app; the website says so instead of "opens soon". */
export function PayOutside(_: { what: string }) {
  return (
    <Card style={{ marginTop: spacing.md, backgroundColor: colors.surface, borderWidth: 0, gap: spacing.sm }}>
      <Muted>{say('plans_in_app')}</Muted>
      <Button small variant="secondary" icon="logo-google-playstore" title={say('get_android')} onPress={() => void Linking.openURL(PLAY_URL)} />
    </Card>
  );
}
