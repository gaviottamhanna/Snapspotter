import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { WHATSAPP_GREEN } from '../src/components/contact';
import { Button, Card, Muted, Screen } from '../src/components/ui';
import { isolate, t } from '../src/i18n';
import { openWhatsApp } from '../src/lib/contact';
import { supportContacts } from '../src/lib/support';
import * as remote from '../src/lib/remote';
import { backendEnabled } from '../src/lib/supabase';
import { colors, font, spacing } from '../src/theme';

const QUESTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export default function Help() {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: remote.fetchSettings, enabled: backendEnabled, staleTime: 6 * 60 * 60_000 });
  const { email, whatsapp } = supportContacts(data?.support);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <Screen edges={[]}>
      <Card>
        <Text style={font.h3}>{t('help.contact_title')}</Text>
        <Muted style={{ marginTop: 4 }}>{t('help.contact_text')}</Muted>
        <Button
          title={t('help.email')}
          icon="mail-outline"
          variant="secondary"
          style={{ marginTop: spacing.md }}
          onPress={() => void Linking.openURL(`mailto:${email}?subject=${encodeURIComponent(t('help.email_subject'))}`)}
        />
        <Text selectable style={[font.small, { color: colors.textMuted, marginTop: 4, textAlign: 'center' }]}>{isolate(email)}</Text>
        {whatsapp ? (
          <Button
            title={t('help.whatsapp')}
            icon="logo-whatsapp"
            style={{ marginTop: spacing.sm, backgroundColor: WHATSAPP_GREEN }}
            onPress={() => void openWhatsApp(whatsapp, t('help.whatsapp_message'))}
          />
        ) : null}
      </Card>

      <Text style={[font.h3, { marginTop: spacing.xl, marginBottom: spacing.sm }]}>{t('help.faq')}</Text>
      <View style={{ gap: spacing.sm }}>
        {QUESTIONS.map((n) => {
          const expanded = open === n;
          return (
            <Card key={n} style={{ paddingVertical: spacing.md }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setOpen(expanded ? null : n)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
              >
                <Text style={[font.label, { flex: 1, fontSize: 15 }]}>{t(`help.q${n}`)}</Text>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
              </Pressable>
              {expanded ? <Text style={[font.body, { marginTop: spacing.sm, color: colors.text }]}>{t(`help.a${n}`)}</Text> : null}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
