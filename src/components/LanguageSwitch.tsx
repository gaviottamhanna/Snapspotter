import React from 'react';
import { Alert, Platform, View, type ViewStyle } from 'react-native';
import { Language, language, setAppLanguage, t } from '../i18n';
import { useStore } from '../store/AppStore';
import { spacing } from '../theme';
import { Chip } from './ui';

/**
 * Switching language restarts the app so the whole layout can flip to right-to-left.
 * The choice is saved on the phone (and on the profile when signed in).
 */
export function useChooseLanguage() {
  const store = useStore();
  return (next: Language) => {
    if (next === language) return;
    const apply = () => {
      if (store.user) store.setLanguage(next);
      // Give the profile write a moment to reach the outbox before the reload.
      setTimeout(() => void setAppLanguage(next), store.user ? 150 : 0);
    };
    if (Platform.OS === 'web' || !store.user) return apply();
    Alert.alert(t('account_language.restart_title'), t('account_language.restart_text'), [
      { text: t('tabs_account.cancel'), style: 'cancel' },
      { text: t('account_language.restart'), onPress: apply },
    ]);
  };
}

/** "English | العربية" chips. Each language is written in itself so anyone can find theirs. */
export function LanguageSwitch({ style }: { style?: ViewStyle }) {
  const choose = useChooseLanguage();
  return (
    <View style={[{ flexDirection: 'row', gap: spacing.sm }, style]} accessibilityRole="radiogroup" accessibilityLabel={t('account_language.title')}>
      <Chip label="English" selected={language === 'en'} onPress={() => choose('en')} />
      <Chip label="العربية" selected={language === 'ar'} onPress={() => choose('ar')} />
    </View>
  );
}
