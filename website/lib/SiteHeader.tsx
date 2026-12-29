import { Ionicons } from '@expo/vector-icons';
import { Link, router, usePathname } from 'expo-router';
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useChooseLanguage } from '@/components/LanguageSwitch';
import { Avatar } from '@/components/ui';
import { language, t } from '@/i18n';
import { useUnreadCount } from '@/lib/readState';
import { useStore } from '@/store/AppStore';
import { colors, font, spacing, weight } from '@/theme';
import { PAGE, useWide } from './layout';
import { say } from './strings';

const LINKS = [
  { href: '/explore', label: 'tabs__layout.explore' },
  { href: '/map', label: 'tabs_explore.map' },
  { href: '/photographers', label: 'tabs__layout.book_a_photographer' },
  { href: '/work', label: 'tabs__layout.jobs' },
  { href: '/photo-sales', label: 'tabs__layout.sales' },
] as const;

/** `over`: on the home page the menu lies on top of the picture, in white. */
export function SiteHeader({ over = false }: { over?: boolean }) {
  const ink = over ? colors.white : colors.text;
  const wide = useWide();
  const path = usePathname();
  const { user, conversations, photographer, creator } = useStore();
  const unread = useUnreadCount(conversations);
  const choose = useChooseLanguage();
  const signedIn = !!user?.verified;

  const languageButton = (
    <Pressable role="button" onPress={() => choose(language === 'ar' ? 'en' : 'ar')} style={{ paddingVertical: 8, paddingHorizontal: 6 }}>
      <Text style={[font.label, { color: over ? colors.white : colors.textMuted }]}>{say('other_language')}</Text>
    </Pressable>
  );

  return (
    <View role="banner" style={over ? { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5, backgroundImage: 'linear-gradient(to bottom, rgba(6,14,26,0.55), rgba(6,14,26,0))' } as object : { backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border, zIndex: 5 }}>
      <View style={{ width: '100%', maxWidth: PAGE, alignSelf: 'center', height: wide ? 68 : 56, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: wide ? spacing.xl : spacing.sm }}>
        <Link href="/" aria-label="SnapSpotter" style={{ display: 'flex' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Image source={require('../../assets/logo.png')} style={{ width: 28, height: 34 }} resizeMode="contain" />
            <Text style={{ fontSize: 18, color: ink, ...weight('800') }}>SnapSpotter</Text>
          </View>
        </Link>
        {wide ? (
          <View role="navigation" style={{ flexDirection: 'row', gap: spacing.xl, flex: 1 }}>
            {LINKS.map((l) => {
              const on = path === l.href;
              return (
                <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined} style={[font.label, { fontSize: 15, paddingVertical: 8, color: on ? colors.primary : ink }]}>
                  {t(l.label)}
                </Link>
              );
            })}
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {languageButton}
        {signedIn ? (
          <>
            <Pressable role="link" accessibilityLabel={t('tabs_account.messages')} onPress={() => router.push('/messages')} style={{ padding: 8 }}>
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={ink} />
              {unread ? <View style={{ position: 'absolute', top: 6, end: 5, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, borderWidth: 1.5, borderColor: colors.background }} /> : null}
            </Pressable>
            <Pressable role="link" accessibilityLabel={t('tabs__layout.account')} onPress={() => router.push('/account')}>
              <Avatar size={34} uri={photographer?.avatar ?? creator?.avatar} name={user.fullName} />
            </Pressable>
          </>
        ) : (
          <>
            {wide ? (
              <Link href="/login" style={[font.label, { fontSize: 15, padding: 8, color: ink }]}>
                {say('log_in')}
              </Link>
            ) : null}
            <Pressable role="link" onPress={() => router.push(wide ? '/signup' : '/login')} style={{ backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14 }}>
              <Text style={[font.label, { color: colors.white }]}>{say(wide ? 'sign_up' : 'log_in')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}
