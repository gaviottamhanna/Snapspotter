import { Stack } from 'expo-router';
import React from 'react';
import { ScrollView } from 'react-native';
import { CategoryGrid } from '../src/components/Categories';
import { t } from '../src/i18n';
import { colors, spacing } from '../src/theme';

/** "See all" from Explore by Category. */
export default function Categories() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }}>
      <Stack.Screen options={{ title: t('categories.title') }} />
      <CategoryGrid />
    </ScrollView>
  );
}
