import type { Role } from '../types';

/** Also 'filmmaker' (a photographer page in Film making). */
type RolePick = Role | 'filmmaker';

/**
 * What a new person picked on the sign-up screen (owner, 11 Dec 2026). It is kept until the
 * code is confirmed, then the role screen applies it instead of asking again.
 */
let pending: RolePick[] | null = null;
export const setSignupRoles = (roles: RolePick[]) => { pending = roles.length ? roles : null; };
export const takeSignupRoles = () => { const r = pending; pending = null; return r; };
