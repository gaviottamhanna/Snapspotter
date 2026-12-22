import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { colors, font, spacing } from '../theme';
import { Button, Field } from './ui';

export type EditField = { key: string; label: string; value: string; multiline?: boolean; numeric?: boolean; maxLength?: number };

/** A small editor for something already posted (title, price, details…). */
export function EditSheet({
  visible, title, fields, onSave, onClose,
}: {
  visible: boolean; title: string; fields: EditField[]; onSave: (values: Record<string, string>) => Promise<void>; onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (visible) setValues(Object.fromEntries(fields.map((f) => [f.key, f.value])));
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    try {
      await onSave(values);
      onClose();
    } catch (e) {
      Alert.alert(t('more_menu.not_saved'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }} keyboardShouldPersistTaps="handled">
            <Text style={[font.h2, { marginBottom: spacing.md }]}>{title}</Text>
            {fields.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                value={values[f.key] ?? ''}
                onChangeText={(v) => setValues((x) => ({ ...x, [f.key]: v }))}
                multiline={f.multiline}
                keyboardType={f.numeric ? 'decimal-pad' : 'default'}
                maxLength={f.maxLength ?? (f.multiline ? 1000 : 100)}
              />
            ))}
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <Button title={t('safety.cancel')} variant="secondary" onPress={onClose} style={{ flex: 1 }} />
              <Button title={t('more_menu.save')} onPress={save} loading={busy} disabled={busy} style={{ flex: 1 }} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

/** "" → null; "50" → 50; anything else throws a readable error. */
export function priceOf(text: string): number | null {
  const s = text.trim();
  if (!s) return null;
  const n = Number(s.replace(/[^0-9.]/g, ''));
  if (!(n > 0 && n <= 100000)) throw new Error(t('sales.price_hint'));
  return n;
}
