import React from 'react';
import { Text } from 'react-native';
import { language, rtlText, t } from '../i18n';
import { LegalDoc } from '../legal/content';
import { font, spacing } from '../theme';
import { Body, Muted, Screen } from './ui';

export function LegalScreen({ doc }: { doc: Record<'en' | 'ar', LegalDoc> }) {
  const d = doc[language];
  return (
    <Screen edges={[]}>
      <Muted>{t('legal.updated', { date: d.updated })}</Muted>
      {d.sections.map((s) => (
        <React.Fragment key={s.heading}>
          <Text style={[font.h3, { marginTop: spacing.xl, marginBottom: spacing.sm }]}>{rtlText(s.heading)}</Text>
          <Body>{rtlText(s.body)}</Body>
        </React.Fragment>
      ))}
    </Screen>
  );
}
