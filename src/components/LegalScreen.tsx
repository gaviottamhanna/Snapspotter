import React from 'react';
import { Text, View } from 'react-native';
import { language, rtlText, t } from '../i18n';
import { LEGAL_DRAFT, LegalDoc } from '../legal/content';
import { colors, font, radius, spacing } from '../theme';
import { Body, Muted, Screen } from './ui';

export function LegalScreen({ doc }: { doc: Record<'en' | 'ar', LegalDoc> }) {
  const d = doc[language];
  return (
    <Screen edges={[]}>
      {LEGAL_DRAFT ? (
        <View style={{ backgroundColor: colors.warning + '1A', borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md }}>
          <Text style={[font.label, { color: colors.text }]}>{t('legal.draft')}</Text>
        </View>
      ) : null}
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
