import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconName, Muted, Title } from '../../src/components/ui';
import { dirIcon, t } from '../../src/i18n';
import { colors, font, radius, spacing } from '../../src/theme';

/** Sales tab (owner, 11-12 Dec 2026): three choices, one under the other; each opens its own page. */
const CHOICES: { icon: IconName; title: string; text: string; href: '/sales' | '/gear' | '/gear?deal=rent' | '/gear?deal=frame' }[] = [
  { icon: 'images-outline', title: 'shop.photos', text: 'shop.photos_text', href: '/sales' },
  { icon: 'camera-outline', title: 'shop.gear', text: 'shop.gear_text', href: '/gear' },
  // Owner (12 Dec 2026): a third choice under the two.
  { icon: 'time-outline', title: 'shop.rent', text: 'shop.rent_text', href: '/gear?deal=rent' },
  // Owner (13 Dec 2026): a place for people who want to buy frames.
  { icon: 'easel-outline', title: 'frames.title', text: 'frames.shop_text', href: '/gear?deal=frame' },
];

export default function SalesTab() {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <Title sub={t('shop.intro')}>{t('tabs__layout.sales')}</Title>
        {CHOICES.map((c) => (
          <Pressable
            key={c.href}
            accessibilityRole="button"
            onPress={() => router.push(c.href)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              padding: spacing.lg,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surface : colors.white,
            })}
          >
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary + '1A', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={c.icon} size={28} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>{t(c.title)}</Text>
              <Muted>{t(c.text)}</Muted>
            </View>
            <Ionicons name={dirIcon('chevron-forward')} size={20} color={colors.textMuted} />
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
