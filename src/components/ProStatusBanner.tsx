import React from 'react';
import { Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../theme';
import type { ProStatus } from '../types';
import { Muted } from './ui';

const INFO: Record<ProStatus, { title: string; text: string; color: string }> = {
  draft: { title: 'Draft', text: 'Only you can see this page. Submit it for review when it is ready.', color: colors.textMuted },
  under_review: { title: 'Under review', text: 'Our team is reviewing your page. This usually takes less than 24 hours.', color: colors.warning },
  published: { title: 'Published', text: 'Your page is live and clients can send you requests.', color: colors.success },
};

export function ProStatusBanner({ status }: { status: ProStatus }) {
  const i = INFO[status];
  return (
    <View style={{ borderLeftWidth: 4, borderLeftColor: i.color, backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.lg }}>
      <Text style={[font.label, { color: i.color }]}>{i.title}</Text>
      <Muted>{i.text}</Muted>
    </View>
  );
}
