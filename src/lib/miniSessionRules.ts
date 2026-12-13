/** Mini session rules with no app imports, so they can be unit tested (owner, 13 Dec 2026). */

/** Today in Beirut as YYYY-MM-DD. */
export function beirutToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export const spotsLeft = (s: { slots: number; slotsTaken: number }) => Math.max(0, s.slots - s.slotsTaken);

/** Checks the form; returns the i18n keys of what is missing or wrong. */
export function checkMiniSession(v: { title: string; location: string; date: string; durationMin: string; slots: string; price: string }, today = beirutToday()): string[] {
  const errors: string[] = [];
  if (v.title.trim().length < 2) errors.push('mini.need_title');
  if (v.location.trim().length < 2) errors.push('mini.need_location');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || Number.isNaN(Date.parse(v.date)) || v.date < today) errors.push('mini.need_date');
  const d = Number(v.durationMin);
  if (!Number.isInteger(d) || d < 5 || d > 240) errors.push('mini.need_duration');
  const s = Number(v.slots);
  if (!Number.isInteger(s) || s < 1 || s > 100) errors.push('mini.need_slots');
  if (v.price.trim() && !(Number(v.price) >= 0)) errors.push('mini.need_price');
  return errors;
}
