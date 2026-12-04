/**
 * SnapSpotter design tokens.
 * Brand colors are PLACEHOLDERS — replace the values in `brand` with the
 * official SnapSpotter palette; every screen reads from here.
 */
const brand = {
  primary: '#E2574C', // main buttons, active tab, links
  primaryDark: '#B83F36',
  accent: '#1F3A5F', // secondary accents, map pins for studios
  gold: '#E8A33D', // Hidden Gems, trial badges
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
export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const },
  h2: { fontSize: 22, fontWeight: '700' as const },
  h3: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  small: { fontSize: 13, fontWeight: '400' as const },
  label: { fontSize: 13, fontWeight: '600' as const },
};
