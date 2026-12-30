/** The app's store. For visitors (no account) the actions that need one open the log-in page. */
import { usePathname } from 'expo-router';
import { useMemo } from 'react';
import { useStore as useAppStore } from '../../../../src/store/AppStore';
import { goLogin } from '../../../lib/dialogs';
import { NOT_IN_FRONT } from '../../../lib/front';

export * from '../../../../src/store/AppStore';

export function useStore(): ReturnType<typeof useAppStore> {
  const app = useAppStore();
  const path = decodeURIComponent(usePathname());
  // Owner, 30 Dec 2026: pages nobody has joined yet and that have no photo are not in the website's lists.
  // Their own address still opens (the invited person needs it to claim the page), and admins see them all.
  const store = useMemo(() => {
    const open = (x: { id: string; slug?: string }) => path.endsWith(`/${x.id}`) || (!!x.slug && path.endsWith(`/${x.slug}`));
    const shown = (x: { id: string; slug?: string; unclaimed?: boolean }, photos: string[]) => app.isAdmin || !x.unclaimed || photos.length > 0 || open(x);
    return {
      ...app,
      photographers: app.photographers.filter((p) => shown(p, p.portfolio)),
      studios: app.studios.filter((s) => shown(s, s.images)).map((s) => (NOT_IN_FRONT.has(s.id) ? { ...s, featured: false } : s)),
    };
  }, [app, path]);
  return useMemo(() => {
    if (store.user?.verified) return store;
    const refuse = async () => ({ ok: false as const, error: 'SIGN_IN_REQUIRED' as const });
    return { ...store, toggleSave: () => goLogin(), report: refuse, block: refuse };
  }, [store]);
}
