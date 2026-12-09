import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { colors, spacing } from '../../src/theme';
import Jobs from '../jobs';

/** Tab-bar version of the /jobs screen (the owner asked for it in the bottom bar). */
export default function JobsTab() {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
        <Title>{t('tabs__layout.jobs')}</Title>
      </View>
      <Jobs />
    </SafeAreaView>
  );
}
