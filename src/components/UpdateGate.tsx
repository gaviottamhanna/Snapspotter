import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Application from 'expo-application';
import React from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { t } from '../i18n';
import * as remote from '../lib/remote';
import { backendEnabled } from '../lib/supabase';
import { mustUpdate, updateRule } from '../lib/version';
import { colors, font, spacing } from '../theme';
import { Button, Muted } from './ui';

const FALLBACK_STORE: Record<string, string> = {
  android: 'https://play.google.com/store/apps/details?id=com.gaviotta.snapspotter',
  ios: 'https://apps.apple.com/search?term=SnapSpotter',
};

/**
 * Blocks the app with "Please update" when this version is older than the minimum stored in the
 * database (app_settings.min_version). Checked at start and when the app comes back to the screen.
 * Offline or without a server it never blocks.
 */
export function UpdateGate({ children }: { children: React.ReactNode }) {
  const enabled = backendEnabled && Platform.OS !== 'web';
  const { data } = useQuery({ queryKey: ['settings'], queryFn: remote.fetchSettings, enabled, staleTime: 30 * 60_000 });
  if (!enabled || !data) return <>{children}</>;
  const rule = updateRule(Platform.OS, data.minVersion, data.storeUrls);
  if (!mustUpdate(Application.nativeApplicationVersion, rule.min)) return <>{children}</>;
  const url = rule.storeUrl ?? FALLBACK_STORE[Platform.OS];
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background }}>
      <Ionicons name="arrow-up-circle-outline" size={56} color={colors.primary} />
      <Text style={[font.h2, { marginTop: spacing.lg, textAlign: 'center' }]}>{t('update.title')}</Text>
      <Muted style={{ textAlign: 'center', marginTop: spacing.sm }}>{t('update.text')}</Muted>
      {url ? <Button title={t('update.button')} style={{ marginTop: spacing.xl, alignSelf: 'stretch' }} onPress={() => void Linking.openURL(url)} /> : null}
    </View>
  );
}
