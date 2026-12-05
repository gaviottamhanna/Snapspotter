import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Text } from 'react-native';
import { Badge, Button, Card, ChipSelect, Empty, Muted, Row, Screen, formatDate } from '../src/components/ui';
import { t } from '../src/i18n';
import { useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

const FILTERS = ['new', 'done'] as const;
const COLOR = { bug: colors.danger, idea: colors.info, other: colors.textMuted } as const;

/** Admin → Feedback: messages and bug reports from Account → Send feedback. */
export default function AdminFeedback() {
  const store = useStore();
  const qc = useQueryClient();
  const [status, setStatus] = useState<(typeof FILTERS)[number]>('new');
  const list = useQuery({ queryKey: ['admin-feedback', status], queryFn: () => store.adminFeedback(status), enabled: store.isAdmin });
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const mark = async (id: string, next: 'new' | 'done') => {
    await store.adminSetFeedbackStatus(id, next);
    await qc.invalidateQueries({ queryKey: ['admin-feedback'] });
  };

  return (
    <Screen>
      <ChipSelect options={FILTERS} value={status} allowNone={false} onChange={(v: (typeof FILTERS)[number] | null) => v && setStatus(v)} labelOf={(v) => t(`admin_feedback.${v}`)} />
      {list.isLoading ? <ActivityIndicator style={{ marginTop: spacing.lg }} /> : null}
      {list.data && !list.data.length ? <Empty icon="chatbox-ellipses-outline" title={t('admin_feedback.empty')} /> : null}
      {list.data?.map((f) => (
        <Card key={f.id} style={{ marginTop: spacing.md, gap: 6 }}>
          <Row style={{ gap: spacing.xs }}>
            <Badge label={t(`feedback.${f.kind}`)} color={COLOR[f.kind]} />
            <Muted>{formatDate(f.createdAt)}</Muted>
          </Row>
          <Text style={font.body} selectable>
            {f.message}
          </Text>
          <Muted>{[f.name, f.email, f.appVersion, f.platform, f.language].filter(Boolean).join(' · ')}</Muted>
          <Row style={{ gap: spacing.sm }}>
            {f.email ? (
              <Button small variant="secondary" style={{ flex: 1 }} icon="mail-outline" title={t('admin_feedback.reply')} onPress={() => void Linking.openURL(`mailto:${f.email}?subject=${encodeURIComponent('SnapSpotter')}`)} />
            ) : null}
            <Button small style={{ flex: 1 }} title={f.status === 'new' ? t('admin_feedback.mark_done') : t('admin_feedback.mark_new')} onPress={() => mark(f.id, f.status === 'new' ? 'done' : 'new')} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
