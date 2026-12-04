import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { t } from '../i18n';
import { useStore } from '../store/AppStore';
import { colors, spacing } from '../theme';
import { Button, Empty } from './ui';

/**
 * What a list shows when it has nothing: a spinner on the first load, a clear error with
 * "Try again" when nothing could be loaded, otherwise the list's own empty message.
 */
export function CatalogEmpty({ empty }: { empty: React.ReactElement }) {
  const { catalogStatus } = useStore();
  if (catalogStatus.loading)
    return (
      <View style={{ paddingVertical: spacing.xxl * 1.5 }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  if (catalogStatus.error)
    return (
      <Empty
        icon="cloud-offline-outline"
        title={t('offline.load_failed')}
        text={t('offline.check_connection')}
        action={<Button title={t('offline.retry')} small variant="secondary" onPress={catalogStatus.retry} />}
      />
    );
  return empty;
}
