import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { t } from '../i18n';
import { acceptsCodes, applyCode, gemErrorKey, setAcceptsCodes } from '../lib/gems';
import type { ProKind } from '../lib/plans';
import { pageId } from '../lib/remote';
import { backendEnabled } from '../lib/supabase';
import { colors, font, radius, spacing } from '../theme';
import { Button, Field, Muted, Row } from './ui';

/** "Accepts SnapSpotter codes" on a public photographer / studio page. */
export function AcceptsCodesBadge({ kind, id }: { kind: ProKind; id: string }) {
  const q = useQuery({ queryKey: ['accepts-codes', kind, id], queryFn: () => acceptsCodes(kind, id), enabled: backendEnabled });
  if (!q.data) return null;
  return (
    <Row style={{ alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surface }}>
      <Ionicons name="diamond-outline" size={14} color={colors.primary} />
      <Text style={[font.small, { color: colors.text }]}>{t('gems.accepts_badge')}</Text>
    </Row>
  );
}

/** For the page owner: accept the codes or not, and check / mark a client's code. */
/** pageSaved=false: the page is not saved yet, so the switch waits until it is (shown on the profile form). */
export function CodePartnerEditor({ kind, uid, pageSaved = true }: { kind: ProKind; uid: string | null; pageSaved?: boolean }) {
  const qc = useQueryClient();
  const id = uid && pageSaved ? pageId(kind, uid) : '';
  const key = ['accepts-codes', kind, id];
  const q = useQuery({ queryKey: key, queryFn: () => acceptsCodes(kind, id), enabled: backendEnabled && !!uid && pageSaved });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const on = !!q.data;

  const fail = (e: unknown) => {
    const k = gemErrorKey(e);
    Alert.alert(t('gems.partner_title'), k ? t(k) : e instanceof Error ? e.message : String(e));
  };

  const toggle = async (v: boolean) => {
    if (!uid) return;
    setBusy(true);
    try {
      await setAcceptsCodes(kind, uid, v);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    if (!uid) return;
    setBusy(true);
    try {
      const { percent } = await applyCode(kind, uid, code, false);
      setBusy(false);
      Alert.alert(t('gems.code_valid_title', { percent }), t('gems.code_valid_text', { percent }), [
        { text: t('gems.cancel'), style: 'cancel' },
        {
          text: t('gems.mark_used'),
          onPress: () =>
            void applyCode(kind, uid, code, true).then(() => {
              setCode('');
              Alert.alert(t('gems.marked_used'));
            }, fail),
        },
      ]);
    } catch (e) {
      setBusy(false);
      fail(e);
    }
  };

  return (
    <View style={{ marginBottom: spacing.lg, padding: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={[font.h3, { flex: 1 }]}>{t('gems.partner_title')}</Text>
        <Switch value={on} disabled={busy || !backendEnabled || !uid || !pageSaved} onValueChange={(v) => void toggle(v)} />
      </Row>
      <Muted style={{ marginTop: spacing.xs }}>{t(kind === 'studio' ? 'gems.partner_text_studio' : 'gems.partner_text_photographer')}</Muted>
      {backendEnabled && uid && !pageSaved ? <Muted style={{ marginTop: spacing.xs }}>{t('gems.partner_after_save')}</Muted> : null}
      {!backendEnabled || !uid ? <Muted style={{ marginTop: spacing.xs }}>{t('gems.needs_connection')}</Muted> : null}
      {on ? (
        <>
          <Field
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            placeholder="GEM10-ABC123"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={20}
            style={{ marginTop: spacing.md }}
          />
          <Button title={t('gems.check_code')} small icon="search" disabled={busy || code.trim().length < 6} onPress={() => void check()} />
        </>
      ) : null}
    </View>
  );
}
