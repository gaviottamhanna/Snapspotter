import type { RolePick } from '../../../../app/(auth)/role';

/**
 * The roles picked on the sign-up form, handed to the role screen after the code is confirmed.
 * In a browser that screen can start twice while it loads, and the app's version forgets the choice at
 * the first start, so the question came up again. Here the choice stays for a few seconds.
 */
let pending: RolePick[] | null = null;
export const setSignupRoles = (roles: RolePick[]) => { pending = roles.length ? roles : null; };
export const takeSignupRoles = () => {
  const r = pending;
  if (r) setTimeout(() => { if (pending === r) pending = null; }, 5000);
  return r;
};
