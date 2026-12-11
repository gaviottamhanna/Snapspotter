import type { Role } from '../types';

/**
 * What a new person picked on the sign-up screen (owner, 11 Dec 2026). It is kept until the
 * code is confirmed, then the role screen applies it instead of asking again.
 */
let pending: Role[] | null = null;
export const setSignupRoles = (roles: Role[]) => { pending = roles.length ? roles : null; };
export const takeSignupRoles = () => { const r = pending; pending = null; return r; };
