import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { t } from '../i18n';
import { colors, font, radius, spacing } from '../theme';
import { Body, Button } from './ui';

export const MILITARY_NOTICE_KEY = 'snapspotter.militaryNoticeSeen';

/** Shown once to everyone: photographing military sites is not allowed in Lebanon (PLAN.md Section 9). */
export function MilitaryNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(MILITARY_NOTICE_KEY)
      .then((v) => setShow(!v))
      .catch(() => {});
  }, []);
  const close = () => {
    setShow(false);
    AsyncStorage.setItem(MILITARY_NOTICE_KEY, '1').catch(() => {});
  };
  if (!show) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: spacing.lg }}>
        <View accessibilityViewIsModal style={{ backgroundColor: colors.background, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }}>
          <Ionicons name="shield-outline" size={36} color={colors.danger} />
          <Text style={font.h2} accessibilityRole="header">
            {t('warnings.notice_title')}
          </Text>
          <Body>{t('warnings.notice_text')}</Body>
          <Button title={t('warnings.notice_ok')} onPress={close} />
        </View>
      </View>
    </Modal>
  );
}
