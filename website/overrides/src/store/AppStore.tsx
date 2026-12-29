/** The app's store. For visitors (no account) the actions that need one open the log-in page. */
import { useMemo } from 'react';
import { useStore as useAppStore } from '../../../../src/store/AppStore';
import { goLogin } from '../../../lib/dialogs';

export * from '../../../../src/store/AppStore';

export function useStore(): ReturnType<typeof useAppStore> {
  const store = useAppStore();
  return useMemo(() => {
    if (store.user?.verified) return store;
    const refuse = async () => ({ ok: false as const, error: 'SIGN_IN_REQUIRED' as const });
    return { ...store, toggleSave: () => goLogin(), report: refuse, block: refuse };
  }, [store]);
}
