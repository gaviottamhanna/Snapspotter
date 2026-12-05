import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { t } from '../i18n';
import { REPORT_REASONS, type ReportReason, type SafetyResult } from '../lib/remote';
import { useStore, type SafetyTarget } from '../store/AppStore';
import { colors, font, spacing } from '../theme';
import { Button, Field, Muted, Row, styles } from './ui';

/** A sentence for a refused report or block. */
export function safetyErrorText(res: SafetyResult) {
  return res.ok ? '' : t(`safety.error_${res.error.toLowerCase()}`);
}

/** Ask "Block X?", then block. Resolves true when blocked. */
export function useBlock() {
  const store = useStore();
  return (target: SafetyTarget, alsoHide?: string[], after?: () => void) =>
    Alert.alert(t('safety.block_title', { name: target.name }), t('safety.block_text'), [
      { text: t('safety.cancel'), style: 'cancel' },
      {
        text: t('safety.block'),
        style: 'destructive',
        onPress: async () => {
          const res = await store.block(target, alsoHide);
          if (!res.ok) return Alert.alert(t('safety.not_blocked'), safetyErrorText(res));
          Alert.alert(t('safety.blocked_title', { name: target.name }), t('safety.blocked_text'));
          after?.();
        },
      },
    ]);
}

/** Bottom sheet: pick a reason, optional note, send. */
export function ReportSheet({
  target,
  onClose,
  canBlock = true,
  alsoHide,
  afterBlock,
}: {
  target: SafetyTarget | null;
  onClose: () => void;
  canBlock?: boolean;
  alsoHide?: string[];
  afterBlock?: () => void;
}) {
  const store = useStore();
  const block = useBlock();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const { height } = useWindowDimensions();

  const close = () => {
    setReason(null);
    setNote('');
    onClose();
  };

  const send = async () => {
    if (!target || !reason) return;
    setBusy(true);
    const res = await store.report(target, reason, note);
    setBusy(false);
    if (!res.ok) return Alert.alert(t('safety.not_sent'), safetyErrorText(res));
    close();
    const buttons = [{ text: t('safety.ok') }];
    if (canBlock)
      buttons.unshift({ text: t('safety.block_too', { name: target.name }), onPress: () => block(target, alsoHide, afterBlock) } as never);
    Alert.alert(t('safety.thanks_title'), t('safety.thanks_text'), buttons);
  };

  return (
    <Modal visible={!!target} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.sheetBackdrop} onPress={close} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheet, { maxHeight: height * 0.88 }]}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={[font.h3, { marginBottom: 4 }]}>{t('safety.report_title', { name: target?.name ?? '' })}</Text>
            <Muted style={{ marginBottom: spacing.md }}>{t('safety.report_sub')}</Muted>
            {REPORT_REASONS.map((r) => (
              <Pressable
                key={r}
                accessibilityRole="radio"
                accessibilityState={{ selected: reason === r }}
                onPress={() => setReason(r)}
                style={[styles.sheetItem, { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }]}
              >
                <Ionicons name={reason === r ? 'radio-button-on' : 'radio-button-off'} size={20} color={reason === r ? colors.primary : colors.textMuted} />
                <Text style={[font.body, { flex: 1 }]}>{t(`safety.reason_${r}`)}</Text>
              </Pressable>
            ))}
            <View style={{ height: spacing.md }} />
            <Field label={t('safety.note')} placeholder={t('safety.note_hint')} value={note} onChangeText={setNote} multiline maxLength={500} />
            <Button title={t('safety.send')} icon="flag-outline" variant="danger" disabled={!reason} loading={busy} onPress={send} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** "Report" and "Block" links at the bottom of a page, place or profile. */
export function SafetyActions({
  target,
  canBlock = true,
  alsoHide,
  afterBlock,
}: {
  target: SafetyTarget;
  canBlock?: boolean;
  alsoHide?: string[];
  afterBlock?: () => void;
}) {
  const store = useStore();
  const block = useBlock();
  const [open, setOpen] = useState<SafetyTarget | null>(null);
  if (store.isBlockedContent(target.id)) return null;
  return (
    <>
      <Row style={{ justifyContent: 'center', gap: spacing.lg, marginTop: spacing.xl }}>
        <Button small variant="ghost" icon="flag-outline" title={t('safety.report')} onPress={() => setOpen(target)} />
        {canBlock ? <Button small variant="ghost" icon="ban-outline" title={t('safety.block')} onPress={() => block(target, alsoHide, afterBlock)} /> : null}
      </Row>
      <ReportSheet target={open} onClose={() => setOpen(null)} canBlock={canBlock} alsoHide={alsoHide} afterBlock={afterBlock} />
    </>
  );
}
