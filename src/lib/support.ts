import { config } from './config';
import { normalizeWhatsApp } from './contactFormat';

/** Support contacts: the database can change them (app_settings.support) without a new app version. */
export function supportContacts(fromDb: unknown) {
  const db = (fromDb && typeof fromDb === 'object' ? fromDb : {}) as { email?: string; whatsapp?: string };
  const email = db.email?.trim() || config.supportEmail;
  const whatsapp = normalizeWhatsApp(db.whatsapp?.trim() || config.supportWhatsapp || '') ?? null;
  return { email, whatsapp };
}
