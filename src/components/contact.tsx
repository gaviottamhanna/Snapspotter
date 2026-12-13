import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { formatWhatsApp, normalizeInstagram, normalizeWhatsApp, openInstagram, openWhatsApp } from '../lib/contact';
import { colors, font, radius, spacing } from '../theme';
import { Field } from './ui';
import { t } from '../i18n';
import { revealContact, type ContactKind } from '../lib/remote';
import { backendEnabled } from '../lib/supabase';

export const WHATSAPP_GREEN = '#1FAF38'; // 3:1+ with white bold text; WhatsApp's own #25D366 is too light

/** A page whose contact details may be shown: known values (my own page, demo data) or server flags. */
export type ContactPage = {
  kind: ContactKind;
  id: string;
  whatsapp?: string;
  instagram?: string;
  hasWhatsapp?: boolean;
  hasInstagram?: boolean;
};

// Details fetched once per page while the app is open.
const revealed = new Map<string, { whatsapp?: string; instagram?: string }>();

/**
 * Contact details are private: on the live backend they are fetched only when a signed-in
 * user taps, and the server logs the tap and applies a daily limit (reveal_contact).
 */
async function getContact(page: ContactPage, channel: 'whatsapp' | 'instagram') {
  const known = channel === 'whatsapp' ? page.whatsapp : page.instagram;
  if (known || !backendEnabled) return known;
  const key = `${page.kind}:${page.id}`;
  const cached = revealed.get(key)?.[channel];
  if (cached) return cached;
  const res = await revealContact(page.kind, page.id, channel);
  if (!res.ok) {
    const msg = {
      SIGN_IN_REQUIRED: t('c_contact.sign_in_required'),
      BLOCKED: t('c_contact.blocked'),
      CONTACT_LIMIT: t('c_contact.limit'),
      OFFLINE: t('c_contact.offline'),
      OTHER: t('c_contact.failed'),
    }[res.error];
    Alert.alert(t('c_contact.not_available'), msg);
    return undefined;
  }
  revealed.set(key, { whatsapp: res.whatsapp, instagram: res.instagram });
  return channel === 'whatsapp' ? res.whatsapp : res.instagram;
}

const hasWhatsApp = (p: ContactPage) => !!p.whatsapp || !!p.hasWhatsapp;
const hasInstagram = (p: ContactPage) => !!p.instagram || !!p.hasInstagram;
export const pageHasWhatsApp = hasWhatsApp;

/** Main call to action: booking and prices are agreed on WhatsApp, not in the app. */
export function WhatsAppButton({
  page,
  getNumber,
  message,
  title = t('c_contact.book_on_whatsapp'),
  onOpened,
}: {
  page?: ContactPage;
  /** For things that are not pages (equipment for sale): fetches the number on tap. */
  getNumber?: () => Promise<string | undefined>;
  message: string;
  title?: string;
  onOpened?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (page ? !hasWhatsApp(page) : !getNumber) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={page?.whatsapp ? t('c_contact.text', { title: title, number: formatWhatsApp(page.whatsapp) }) : title}
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          const number = getNumber ? await getNumber() : await getContact(page!, 'whatsapp');
          if (!number) return;
          onOpened?.();
          await openWhatsApp(number, message);
        } finally {
          setBusy(false);
        }
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        backgroundColor: WHATSAPP_GREEN,
        borderRadius: radius.md,
        minHeight: 50,
        paddingHorizontal: spacing.lg,
        opacity: pressed || busy ? 0.85 : 1,
      })}
    >
      {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />}
      <Text style={[font.label, { color: '#FFFFFF', fontSize: 16 }]}>{title}</Text>
    </Pressable>
  );
}

export function InstagramButton({ page, onOpened }: { page: ContactPage; onOpened?: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!hasInstagram(page)) return null;
  const label = page.instagram ? `@${page.instagram}` : t('c_contact.instagram_profile');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={page.instagram ? t('c_contact.instagram', { username: page.instagram }) : label}
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          const username = await getContact(page, 'instagram');
          if (!username) return;
          onOpened?.();
          await openInstagram(username);
        } finally {
          setBusy(false);
        }
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        minHeight: 44,
        paddingHorizontal: spacing.lg,
        opacity: pressed || busy ? 0.8 : 1,
      })}
    >
      <Ionicons name="logo-instagram" size={20} color={colors.text} />
      <Text style={font.label}>{label}</Text>
    </Pressable>
  );
}

export type ContactValues = { whatsapp: string; instagram: string };

/** Checks the typed values; returns the cleaned values or the errors to show. */
export function checkContact(v: ContactValues): { whatsapp?: string; instagram?: string; errors: Partial<ContactValues> } {
  const errors: Partial<ContactValues> = {};
  const wa = v.whatsapp.trim() ? normalizeWhatsApp(v.whatsapp) : undefined;
  if (wa === null) errors.whatsapp = t('c_contact.whatsapp_invalid');
  const ig = v.instagram.trim() ? normalizeInstagram(v.instagram) : undefined;
  if (ig === null) errors.instagram = t('c_contact.instagram_invalid');
  return { whatsapp: wa ?? undefined, instagram: ig ?? undefined, errors };
}

/** WhatsApp (+961) and Instagram fields for profile and listing forms. */
export function ContactFields({
  value,
  onChange,
  errors,
  hideWhatsapp,
}: {
  value: ContactValues;
  onChange: (v: ContactValues) => void;
  errors: Partial<ContactValues>;
  /** Influencers keep their number private (owner, 13 Dec 2026). */
  hideWhatsapp?: boolean;
}) {
  return (
    <View>
      {hideWhatsapp ? null : (
      <>
      <Text style={[font.label, { marginBottom: 6 }]}>{t('c_contact.whatsapp_number_optional')}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ height: 50, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
          <Text style={font.body}>+961</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Field
            value={value.whatsapp}
            onChangeText={(whatsapp) => onChange({ ...value, whatsapp })}
            keyboardType="phone-pad"
            placeholder="70 123 456"
            error={errors.whatsapp}
            hint={t('c_contact.clients_tap_book_on_whatsapp')}
          />
        </View>
      </View>
      </>
      )}
      <Field
        label={t('c_contact.instagram_optional')}
        value={value.instagram}
        onChangeText={(instagram) => onChange({ ...value, instagram })}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="@yourname"
        error={errors.instagram}
      />
    </View>
  );
}

/** Text to show in a form field for a stored number ("96170123456" → "70 123 456"). */
export const whatsappInput = (n?: string) => (n ? formatWhatsApp(n).replace(/^\+961 /, '') : '');
