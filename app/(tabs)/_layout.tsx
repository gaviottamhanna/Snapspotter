import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { colors, weight } from '../../src/theme';
import { t } from '../../src/i18n';

export default function TabsLayout() {
  // Room for the taller camera button and full labels, above the phone's home bar.
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { height: 70 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 8 },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 10, lineHeight: 14, flexShrink: 0, ...weight('600') },
      }}
    >
      <Tabs.Screen
        name="explore"
        options={{ title: t('tabs__layout.explore'), tabBarIcon: ({ color, size }) => <Ionicons name="compass-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="photographers"
        options={{
          title: t('tabs__layout.book_a_photographer'),
          tabBarItemStyle: { flex: 1.6 },
          tabBarIcon: ({ focused }) => (
            <View
              style={{
                width: 44,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: focused ? colors.primary : colors.primary + '1F',
              }}
            >
              <Ionicons name="camera" size={18} color={focused ? colors.white : colors.primary} />
            </View>
          ),
          // Two short lines on narrow phones (6 tabs), so the whole label stays readable.
          tabBarLabel: () => (
            <Text numberOfLines={2} style={{ fontSize: 10, lineHeight: 12, textAlign: 'center', color: colors.primary, ...weight('700') }}>
              {t('tabs__layout.book_a_photographer')}
            </Text>
          ),
        }}
      />
      <Tabs.Screen
        name="work"
        options={{ title: t('tabs__layout.jobs'), tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="photo-sales"
        options={{ title: t('tabs__layout.sales'), tabBarIcon: ({ color, size }) => <Ionicons name="pricetag-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="saved"
        options={{ title: t('tabs__layout.saved'), tabBarIcon: ({ color, size }) => <Ionicons name="bookmark-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: t('tabs__layout.account'), tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" color={color as string} size={size} /> }}
      />
    </Tabs>
  );
}
