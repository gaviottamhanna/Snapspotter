import { Ionicons } from '@expo/vector-icons';
import { Tabs, router, usePathname } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { t } from '@/i18n';
import { colors, spacing, weight } from '@/theme';
import { useWide } from '../../../lib/layout';

const TABS = [
  { name: 'explore', label: 'tabs__layout.explore', icon: 'compass-outline' },
  { name: 'photographers', label: 'tabs__layout.book_a_photographer', icon: 'camera-outline' },
  { name: 'work', label: 'tabs__layout.jobs', icon: 'briefcase-outline' },
  { name: 'photo-sales', label: 'tabs__layout.sales', icon: 'pricetag-outline' },
  { name: 'account', label: 'tabs__layout.account', icon: 'person-circle-outline' },
] as const;

/** Bottom buttons on phones; on a computer the top menu does the same job. */
export default function TabsLayout() {
  const wide = useWide();
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => (wide ? null : <Bar />)}>
      {TABS.map((x) => (
        <Tabs.Screen key={x.name} name={x.name} options={{ title: t(x.label) }} />
      ))}
    </Tabs>
  );
}

function Bar() {
  const path = usePathname();
  return (
    <View role="navigation" style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background, paddingTop: 7, paddingBottom: 'max(7px, env(safe-area-inset-bottom))' as never, paddingHorizontal: spacing.xs }}>
      {TABS.map((x) => {
        const on = path === `/${x.name}`;
        const color = on ? colors.primary : colors.textMuted;
        return (
          <Pressable key={x.name} role="link" aria-current={on ? 'page' : undefined} onPress={() => router.navigate(`/${x.name}` as never)} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
            <Ionicons name={x.icon} size={24} color={color} />
            <Text numberOfLines={1} style={{ fontSize: 11, color, ...weight('600') }}>{t(x.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
