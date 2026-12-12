/**
 * App Store / Google Play review account (12 Dec 2026). Store reviewers cannot read a login email,
 * so this one address signs in with a password typed in the code box instead of an emailed code.
 * The password is NOT in the code: it is set on the account in Supabase and given only to the
 * stores in their "App access / Sign-in information" forms.
 */
export const REVIEW_EMAIL = 'review@snapspotter.app';
/** Length of the review password typed in the code box (normal codes have 6 digits). */
export const REVIEW_CODE_LENGTH = 8;

export const isReviewEmail = (email?: string | null) => !!email && email.trim().toLowerCase() === REVIEW_EMAIL;
