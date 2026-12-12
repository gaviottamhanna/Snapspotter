/** Phone and username helpers with no React Native imports (unit-tested with node --test). */
import { latinDigits } from './digits';

/* -------------------------------- WhatsApp -------------------------------- */

// Lebanese mobile numbers: 03 xxx xxx, or 70 / 71 / 76 / 78 / 79 / 81 xxx xxx.
const LB_MOBILE = /^(3\d{6}|(70|71|76|78|79|81)\d{6})$/;

/**
 * Accepts what people type ("03 123 456", "+961 70 123456", "0096171123456", "70-123-456")
 * and returns the international form without "+" ("96170123456"), or null if it is not a
 * Lebanese mobile number (WhatsApp needs a mobile).
 */
export function normalizeWhatsApp(input: string): string | null {
  let d = latinDigits(input).replace(/[^\d+]/g, '');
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


/**
 * A phone number for sign-in codes, in international form (+9613123456), or null when it can't be one.
 * Lebanese numbers are often written with a leading 0 ("03 123 456"): the 0 is dropped after the country code.
 * A number typed with its own + or 00 prefix keeps it.
 */
export function phoneE164(countryCode: string, phone: string): string | null {
  const raw = latinDigits(phone).trim();
  let digits: string;
  if (/^(\+|00)/.test(raw)) digits = raw.replace(/^00/, '').replace(/\D/g, '');
  else digits = countryCode.replace(/\D/g, '') + raw.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
}
