import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, IconName, Muted, Screen, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { Role } from '../../src/types';
import { t } from '../../src/i18n';
import { LanguageSwitch } from '../../src/components/LanguageSwitch';
import { takeSignupRoles } from '../../src/lib/signupRoles';

/** A choice on the sign-up / role screens. "filmmaker" is a photographer page in the Film making category. */
export type RolePick = Role | 'filmmaker';
export const ROLE_OPTIONS: { role: RolePick; title: string; text: string; icon: IconName; setup?: string }[] = [
  { role: 'explorer', title: t('auth_role.explore_book'), text: t('auth_role.browse_places_save_them_and'), icon: 'compass-outline' },
  { role: 'photographer', title: t('auth_role.photographer'), text: t('auth_role.build_a_portfolio_and_receive'), icon: 'camera-outline', setup: '/pro/photographer' },
  // Owner (16 Dec 2026): film making and agencies are their own choices on the first page.
  { role: 'filmmaker', title: t('filmmaking.role_short'), text: t('filmmaking.role_text'), icon: 'film-outline', setup: '/pro/photographer?category=filmmaking' },
  { role: 'studio', title: t('auth_role.studio'), text: t('auth_role.show_your_studio_equipment_prices'), icon: 'business-outline', setup: '/pro/studio' },
  { role: 'creator', title: t('auth_role.influencer_creator'), text: t('auth_role.use_the_app_for_free'), icon: 'sparkles-outline', setup: '/pro/creator' },
  { role: 'agency', title: t('agency.role_title'), text: t('agency.role_text'), icon: 'megaphone-outline', setup: '/pro/agency' },
  { role: 'model', title: t('model.role_title'), text: t('model.role_text'), icon: 'person-outline', setup: '/pro/model' },
  { role: 'location_owner', title: t('auth_role.location_owner'), text: t('auth_role.list_a_house_apartment_yacht'), icon: 'home-outline', setup: '/location/new' },
];

/** Saves the roles, goes to Explore, and opens the setup screen of the first pro role. */
export function applyRoles(selected: RolePick[], setRoles: (r: Role[]) => void) {
  const asRoles = [...new Set(selected.map((r): Role => (r === 'filmmaker' ? 'photographer' : r)))];
  const roles: Role[] = asRoles.includes('explorer') ? asRoles : ['explorer', ...asRoles];
  setRoles(roles);
  router.replace('/explore');
  const first = ROLE_OPTIONS.find((o) => o.setup && selected.includes(o.role));
  if (first?.setup) setTimeout(() => router.push(first.setup as never), 50);
}

export default function ChooseRole() {
  const { setRoles } = useStore();
  const [selected, setSelected] = useState<RolePick[]>(['explorer']);
  // Chosen already on the sign-up screen: don't ask twice.
  const [fromSignup] = useState(takeSignupRoles);
  useEffect(() => {
    if (fromSignup) applyRoles(fromSignup, setRoles);
  }, [fromSignup, setRoles]);

  const toggle = (r: RolePick) => setSelected((s) => (s.includes(r) ? s.filter((x) => x !== r) : [...s, r]));

  const done = () => applyRoles(selected, setRoles);
  if (fromSignup) return null;

  return (
    <Screen>
      <LanguageSwitch style={{ alignSelf: 'flex-end', marginBottom: spacing.md }} />
      <Title sub={t('auth_role.everyone_can_browse_the_whole')}>
        {t('auth_role.how_will_you_use_snapspotter')}</Title>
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
      <Button title={t('auth_role.continue')} onPress={done} disabled={selected.length === 0} style={{ marginTop: spacing.xl }} />
    </Screen>
  );
}
