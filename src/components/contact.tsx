import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatWhatsApp, normalizeInstagram, normalizeWhatsApp, openInstagram, openWhatsApp } from '../lib/contact';
import { colors, font, radius, spacing } from '../theme';
import { Field } from './ui';
import { t } from '../i18n';

export const WHATSAPP_GREEN = '#1FAF38'; // 3:1+ with white bold text; WhatsApp's own #25D366 is too light

/** Main call to action: booking and prices are agreed on WhatsApp, not in the app. */
export function WhatsAppButton({ number, message, title = t('c_contact.book_on_whatsapp'), onOpened }: { number?: string; message: string; title?: string; onOpened?: () => void }) {
  if (!number) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('c_contact.text', { title: title, number: formatWhatsApp(number) })}
      onPress={async () => {
        onOpened?.();
        await openWhatsApp(number, message);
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
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
      <Text style={[font.label, { color: '#FFFFFF', fontSize: 16 }]}>{title}</Text>
    </Pressable>
  );
}

export function InstagramButton({ username, onOpened }: { username?: string; onOpened?: () => void }) {
  if (!username) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('c_contact.instagram', { username: username })}
      onPress={async () => {
        onOpened?.();
        await openInstagram(username);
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
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Ionicons name="logo-instagram" size={20} color={colors.text} />
      <Text style={font.label}>@{username}</Text>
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
export function ContactFields({ value, onChange, errors }: { value: ContactValues; onChange: (v: ContactValues) => void; errors: Partial<ContactValues> }) {
  return (
    <View>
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
