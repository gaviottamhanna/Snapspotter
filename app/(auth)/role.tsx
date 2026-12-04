import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, IconName, Muted, Screen, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { Role } from '../../src/types';

export const ROLE_OPTIONS: { role: Role; title: string; text: string; icon: IconName; setup?: string }[] = [
  { role: 'explorer', title: 'Explore & Book', text: 'Browse places, save them, and contact or request bookings.', icon: 'compass-outline' },
  { role: 'photographer', title: 'Photographer', text: 'Build a portfolio and receive shoot requests.', icon: 'camera-outline', setup: '/pro/photographer' },
  { role: 'studio', title: 'Studio', text: 'Show your studio, equipment, prices and services.', icon: 'business-outline', setup: '/pro/studio' },
  { role: 'creator', title: 'Influencer / Creator', text: 'Use the app for free and create a Creator page for collaborations.', icon: 'sparkles-outline', setup: '/pro/creator' },
  { role: 'location_owner', title: 'Location Owner', text: 'List a house, apartment, yacht or any place available for shoots.', icon: 'home-outline', setup: '/location/new' },
];

export default function ChooseRole() {
  const { setRoles } = useStore();
  const [selected, setSelected] = useState<Role[]>(['explorer']);

  const toggle = (r: Role) => setSelected((s) => (s.includes(r) ? s.filter((x) => x !== r) : [...s, r]));

  const done = () => {
    const roles: Role[] = selected.includes('explorer') ? selected : ['explorer', ...selected];
    setRoles(roles);
    router.replace('/explore');
    const first = ROLE_OPTIONS.find((o) => o.setup && roles.includes(o.role));
    if (first?.setup) setTimeout(() => router.push(first.setup as never), 50);
  };

  return (
    <Screen>
      <Title sub="Everyone can browse the whole app. You can add another role later from your account.">
        How will you use SnapSpotter?
      </Title>
      <View style={{ gap: spacing.md }}>
        {ROLE_OPTIONS.map((o) => {
          const on = selected.includes(o.role);
          return (
            <Pressable
              key={o.role}
              onPress={() => toggle(o.role)}
              style={{
                flexDirection: 'row',
                gap: spacing.md,
                padding: spacing.lg,
                borderRadius: radius.lg,
                borderWidth: 2,
                borderColor: on ? colors.primary : colors.border,
                backgroundColor: on ? colors.primary + '0D' : colors.white,
              }}
            >
              <Ionicons name={o.icon} size={26} color={on ? colors.primary : colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{o.title}</Text>
                <Muted>{o.text}</Muted>
              </View>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.primary : colors.border} />
            </Pressable>
          );
        })}
      </View>
      <Button title="Continue" onPress={done} disabled={selected.length === 0} style={{ marginTop: spacing.xl }} />
    </Screen>
  );
}
