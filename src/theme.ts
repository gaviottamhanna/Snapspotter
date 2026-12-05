import { Platform } from 'react-native';
import { isRTL } from './i18n';

/**
 * SnapSpotter design tokens, taken from the SnapSpotter logo
 * (green pin, black shutter and bird, gold tip). Every screen reads from here.
 */
const brand = {
  /** Buttons, links, active tab. A deeper shade of the logo green so white text stays readable (5:1). */
  primary: '#2F7F33',
  primaryDark: '#24622A',
  /** Exact logo green: map pins, icons, large highlights. */
  green: '#4CA549',
  /** Logo black: specialty badges, studio pins. */
  accent: '#111214',
  /** Logo gold (pin tip): decorative fills only. Put dark text on it. */
  gold: '#D8B758',
  /** Gold dark enough for text on white. */
  goldText: '#8A6A1F',
};

export const colors = {
  ...brand,
  background: '#FFFFFF',
  surface: '#F6F6F8',
  border: '#E4E4E9',
  text: '#16161D',
  textMuted: '#6B6B78',
  white: '#FFFFFF',
  success: '#2E9E5B',
  warning: '#D98B1A',
  danger: '#D64545',
  info: '#3B6FD8',
  overlay: 'rgba(0,0,0,0.45)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };
/**
 * In Arabic the app uses Cairo (loaded in app/_layout.tsx), which has clear Arabic letters
 * and matching Latin ones for names and prices. English keeps the system font.
 */
const arabicFamily = {
  '400': 'Cairo_400Regular',
  '600': 'Cairo_600SemiBold',
  '700': 'Cairo_700Bold',
  '800': 'Cairo_800ExtraBold',
} as const;
type Weight = keyof typeof arabicFamily;
/** Use for any text style that sets its own weight: `{ ...weight('700') }`. */
export const weight = (w: Weight) =>
  isRTL ? { fontFamily: arabicFamily[w], fontWeight: 'normal' as const } : { fontWeight: w };

/**
 * Text starts on the reading side even when it is a Latin name or a price inside the Arabic
 * layout ("Gaviotta" lines up on the right like the Arabic lines around it). Phones flip
 * 'left' to the start side in right-to-left; the web does not, so it gets 'right'.
 * Line height: Cairo's own line spacing is kept (it leaves room for Arabic marks; a smaller
 * lineHeight clips the tops of letters on Android).
 */
const start = { textAlign: Platform.OS === 'web' && isRTL ? ('right' as const) : ('left' as const) };

export const font = {
  h1: { fontSize: 28, ...weight('800'), ...start },
  h2: { fontSize: 22, ...weight('700'), ...start },
  h3: { fontSize: 17, ...weight('700'), ...start },
  body: { fontSize: 15, ...weight('400'), ...start },
  small: { fontSize: 13, ...weight('400'), ...start },
  label: { fontSize: 13, ...weight('600'), ...start },
};
