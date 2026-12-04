import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { useOnline } from '../lib/network';
import { useStore } from '../store/AppStore';
import { colors, font, spacing } from '../theme';

/**
 * Thin bar at the top of the app while there is no connection, and while changes made
 * offline (messages, inquiries, edits) are still waiting to be sent.
 */
export function OfflineBar() {
  const online = useOnline();
  const { pendingWrites } = useStore();
  const insets = useSafeAreaInsets();
  if (online && pendingWrites === 0) return null;
  const text = !online
    ? pendingWrites > 0
      ? `${t('offline.bar')} · ${t('offline.waiting', { count: pendingWrites })}`
      : t('offline.bar')
    : t('offline.sending', { count: pendingWrites });
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        paddingTop: insets.top + 4,
        paddingBottom: 6,
        paddingHorizontal: spacing.lg,
        backgroundColor: online ? colors.info : colors.text,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
      }}
    >
      <Ionicons name={online ? 'cloud-upload-outline' : 'cloud-offline-outline'} size={16} color={colors.white} />
      <Text style={[font.label, { color: colors.white, flex: 1 }]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}
