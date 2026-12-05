import React from 'react';
import { View } from 'react-native';
import { t } from '../i18n';
import type { CodeChannel } from '../store/AppStore';
import { font, spacing } from '../theme';
import { ChipSelect, Muted } from './ui';
import { Text } from 'react-native';

const CHANNELS: readonly CodeChannel[] = ['email', 'sms', 'whatsapp'];

/** "Send my code by: Email · SMS · WhatsApp" — the person chooses. */
export function CodeChannelPicker({ value, onChange }: { value: CodeChannel; onChange: (c: CodeChannel) => void }) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={[font.label, { marginBottom: 6 }]}>{t('auth_channel.label')}</Text>
      <ChipSelect options={CHANNELS} value={value} onChange={(c: CodeChannel | null) => c && onChange(c)} allowNone={false} labelOf={(c) => t(`auth_channel.${c}`)} />
      {value !== 'email' ? <Muted style={{ marginTop: 6 }}>{t(value === 'sms' ? 'auth_channel.sms_note' : 'auth_channel.whatsapp_note')}</Muted> : null}
    </View>
  );
}
