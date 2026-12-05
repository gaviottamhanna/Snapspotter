import React from 'react';
import { View } from 'react-native';
import { t } from '../i18n';
import { WARNING_PRESETS, hasPresetLine, presetText, togglePresetLine } from '../lib/warnings';
import { spacing } from '../theme';
import { Chip, Muted } from './ui';

/** Chips under a place's warning fields: each adds (or removes) a ready warning in English and Arabic. */
export function WarningPresets({ en, ar, onChange }: { en: string; ar: string; onChange: (en: string, ar: string) => void }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Muted style={{ marginBottom: 6 }}>{t('warnings.presets')}</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {WARNING_PRESETS.map((k) => {
          const p = presetText(k);
          return (
            <Chip
              key={k}
              icon="warning-outline"
              label={t(`warnings.${k}`)}
              selected={hasPresetLine(en, p.en)}
              onPress={() => {
                const on = !hasPresetLine(en, p.en);
                // Keep both languages in step: add to both, or take out of both.
                onChange(togglePresetLine(en, p.en), on === !hasPresetLine(ar, p.ar) ? togglePresetLine(ar, p.ar) : ar);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
