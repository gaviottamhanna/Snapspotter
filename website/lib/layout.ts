import { useWindowDimensions } from 'react-native';

/** Computer layout (top menu, grids) from this width; below it the phone layout stays. */
export const WIDE = 900;
export const PAGE = 1200;
export const useWide = () => useWindowDimensions().width >= WIDE;

/** Screens a visitor can open without an account. The rest ask to log in first. */
const PUBLIC = ['', 'explore', 'photographers', 'map', 'search', 'place', 'photographer', 'studio', 'p', 'category', 'categories', 'gem', 'guide', 'legal', 'help', '+not-found'];
export function isPublicPath(path: string): boolean {
  const [first, second] = path.split('?')[0].split('/').filter(Boolean);
  if (first === 'place' && second === 'add-photo') return false;
  return PUBLIC.includes(first ?? '');
}

/** How wide a page may be on a computer. */
export function pageWidth(path: string): number | undefined {
  const [first, second] = path.split('/').filter(Boolean);
  if (!first || first === 'map' || first === 'photo-map' || first === 'story') return undefined;
  if (['explore', 'photographers', 'category'].includes(first)) return PAGE;
  if (['place', 'studio', 'photographer', 'gem', 'creator', 'agency', 'model'].includes(first) && second !== 'add-photo') return 1040;
  if (['signup', 'login', 'verify', 'forgot', 'role'].includes(first)) return 520;
  if (first.startsWith('admin')) return 960;
  return 760;
}

const NEXT = 'snapspotter-next';
/** Remembers the page a visitor wanted, to open it right after logging in. */
export function rememberPage(path: string) {
  try {
    sessionStorage.setItem(NEXT, path);
  } catch {
    // private mode
  }
}
export function takePage(): string | null {
  try {
    const p = sessionStorage.getItem(NEXT);
    sessionStorage.removeItem(NEXT);
    return p && /^\/(?!\/)/.test(p) ? p : null;
  } catch {
    return null;
  }
}
