/** Phone and username helpers with no React Native imports (unit-tested with node --test). */

/* -------------------------------- WhatsApp -------------------------------- */

// Lebanese mobile numbers: 03 xxx xxx, or 70 / 71 / 76 / 78 / 79 / 81 xxx xxx.
const LB_MOBILE = /^(3\d{6}|(70|71|76|78|79|81)\d{6})$/;

/**
 * Accepts what people type ("03 123 456", "+961 70 123456", "0096171123456", "70-123-456")
 * and returns the international form without "+" ("96170123456"), or null if it is not a
 * Lebanese mobile number (WhatsApp needs a mobile).
 */
export function normalizeWhatsApp(input: string): string | null {
  let d = input.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('961')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return LB_MOBILE.test(d) ? `961${d}` : null;
}

/** "96170123456" → "+961 70 123 456"; "9613123456" → "+961 3 123 456". */
export function formatWhatsApp(n: string): string {
  const local = n.replace(/^961/, '');
  const head = local.startsWith('3') ? local.slice(0, 1) : local.slice(0, 2);
  const rest = local.slice(head.length);
  return `+961 ${head} ${rest.slice(0, 3)} ${rest.slice(3)}`;
}

export const whatsappUrl = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

export const whatsappMessage = {
  photographer: (name: string) => `Hi ${name}, I found you on SnapSpotter and I'd like to book a photoshoot.`,
  studio: (name: string) => `Hi ${name}, I found your studio on SnapSpotter and I'd like to book it.`,
  creator: (name: string) => `Hi ${name}, I found you on SnapSpotter and I'd like to talk about a collaboration.`,
  place: (name: string) => `Hi, I found ${name} on SnapSpotter and I'd like to book it for a shoot.`,
};

/* -------------------------------- Instagram ------------------------------- */

const IG_USER = /^(?!.*\.\.)(?!\.)[a-z0-9._]{1,30}(?<!\.)$/;

/** "@Name", "instagram.com/name/", "https://www.instagram.com/name?igsh=…" → "name"; invalid → null. */
export function normalizeInstagram(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^https?:\/\//, '').replace(/^(www\.)?(instagram\.com|instagr\.am)\//, '');
  s = s.split(/[/?#]/)[0].replace(/^@/, '');
  return IG_USER.test(s) ? s : null;
}

