/**
 * Translations (English + Lebanese-friendly Arabic) and right-to-left layout.
 *
 * Changing language reloads the app: React Native can only switch the whole layout
 * between left-to-right and right-to-left at start-up. Because of that the language is
 * known synchronously when the app starts (I18nManager.isRTL on phones, localStorage on
 * the web), so `t()` can be used anywhere, including outside components.
 *
 * TODO(i18n): French (fr.json) — add the file, list it in `resources`, and offer it in
 * the Account language switch. French is left-to-right like English.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { I18nManager, Platform } from 'react-native';
import ar from './ar.json';
import en from './en.json';

// TODO (PLAN.md Section 9, "Later"): French. Add 'fr' here, a src/i18n/fr.json with every key of
// en.json (npm run check-i18n compares them), the language choice in Account → Language, French
// legal texts in src/legal/content.ts, and French names in the search aliases (src/lib/searchText.ts).
export type Language = 'en' | 'ar';
const KEY = 'snapspotter-language';

function startLanguage(): Language {
  if (Platform.OS === 'web') {
    try {
      const saved = globalThis.localStorage?.getItem(KEY);
      if (saved === 'ar' || saved === 'en') return saved;
    } catch {
      // private mode
    }
    return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
  }
  // On phones the layout direction survives restarts and follows the device language
  // until the user picks one, so it tells us the language before anything renders.
  return I18nManager.isRTL ? 'ar' : 'en';
}

export const language: Language = startLanguage();
export const isRTL = language === 'ar';

/** Keeps a piece of mixed-direction text (Latin name, number, price) in its own direction. */
export const isolate = (value: unknown) => {
  const s = String(value ?? '');
  return s && /[A-Za-z0-9$+@]/.test(s) ? `\u2068${s}\u2069` : s;
};

/**
 * An Arabic line that starts with a Latin word ("SnapSpotter تطبيق…", "Instagram @…") would be
 * laid out left to right, putting the full stop on the wrong side. A right-to-left mark at
 * the start of each such line keeps it right to left. Does nothing in English.
 */
export const rtlText = (text: string) =>
  isRTL && text
    ? text
        .split('\n')
        .map((line) => (/^[\s•\-–]*[A-Za-z0-9$@+]/.test(line) ? `\u200F${line}` : line))
        .join('\n')
    : text;

i18n.use({ type: 'postProcessor', name: 'rtl', process: (value: string) => rtlText(value) });

void i18n.init({
  postProcess: isRTL ? ['rtl'] : false,
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: language,
  fallbackLng: 'en',
  // In Arabic, each inserted value (a name, phone number, "$150", a date) is wrapped in
  // invisible Unicode direction isolates (FSI … PDI) so it keeps its own direction and
  // does not reorder the Arabic words around it.
  interpolation: isRTL ? { escapeValue: true, escape: isolate } : { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
  document.documentElement.lang = language;
}

export const t = i18n.t.bind(i18n);
export default i18n;

/** Save the language, switch layout direction and restart the app. */
export async function setAppLanguage(next: Language) {
  if (next === language) return;
  await AsyncStorage.setItem(KEY, next).catch(() => {});
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(KEY, next);
    } catch {
      // ignore
    }
    globalThis.location?.reload();
    return;
  }
  I18nManager.allowRTL(next === 'ar');
  I18nManager.forceRTL(next === 'ar');
  await reloadAppAsync('language changed');
}

/** Arrows and chevrons point the other way in Arabic. */
export function dirIcon<N extends string>(name: N): N {
  if (!isRTL) return name;
  const swapped = name.includes('forward') ? name.replace('forward', 'back') : name.includes('back') ? name.replace('back', 'forward') : name;
  return swapped as N;
}

/** Numbers stay Western (0-9), as most Lebanese apps show prices and phone numbers. */
export const locale = isRTL ? 'ar-LB-u-nu-latn' : 'en-GB';

/**
 * Translate a data value shown as a label (region, place type, specialty, filter option...).
 * Values stay in English in the database and in filters; only the label changes.
 */
export const tOpt = (value: string) => (value ? t(`options.${value}`, { defaultValue: value }) : value);

/** "Beirut · Rooftop" style lines from data values. */
export const tJoin = (values: readonly (string | false | null | undefined)[], sep = ' · ') =>
  values.filter(Boolean).map((v) => tOpt(v as string)).join(sep);

/** Conversation context is stored in English ("Request: Portrait"); show it in the app language. */
export function contextLabel(context: string) {
  const m = /^Request: (.+)$/.exec(context);
  if (m) return t('context.request', { service: tOpt(m[1]) });
  return tOpt(context);
}
