import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { WhatsAppButton } from '../../src/components/contact';
import { ReportSheet, useBlock } from '../../src/components/Safety';
import { MoreMenu, confirmDelete } from '../../src/components/MoreMenu';
import { EditSheet } from '../../src/components/EditSheet';
import { Badge, Button, Card, Empty, Muted, Row } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { deleteJob, listJobs, listMyJobs, setJobStatus, updateJob, type Job } from '../../src/lib/market';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

/** Jobs for photographers (owner's decision, 9 Dec 2026): studios and photographers post, others answer on WhatsApp. */
export default function Jobs() {
  const store = useStore();
  const qc = useQueryClient();
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const [editing, setEditing] = useState<Job | null>(null);
  const block = useBlock();
  const signedIn = !!store.user;
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: listJobs });
  const mine = useQuery({ queryKey: ['my-jobs'], queryFn: listMyJobs, enabled: signedIn });
  const canPost = !!store.photographer || !!store.studio;
  const myIds = new Set((mine.data ?? []).map((j) => j.id));

  const pageName = (j: Job) =>
    (j.pageKind === 'studio' ? store.studios.find((s) => s.id === j.pageId)?.name : store.photographers.find((p) => p.id === j.pageId)?.name) ??
    t(j.pageKind === 'studio' ? 'jobs.a_studio' : 'jobs.a_photographer');

  const reload = () => {
    void qc.invalidateQueries({ queryKey: ['jobs'] });
    void qc.invalidateQueries({ queryKey: ['my-jobs'] });
  };

  // Owner (22 Dec 2026): ⋮ on every post: the owner edits or deletes, others report.
  const actionsFor = (j: Job, own: boolean) =>
    own
      ? [
          { label: t('more_menu.edit'), onPress: () => setEditing(j) },
          j.status === 'open'
            ? { label: t('jobs.close'), onPress: () => void setJobStatus(j.id, 'closed').then(reload) }
            : { label: t('jobs.reopen'), onPress: () => void setJobStatus(j.id, 'open').then(reload) },
          { label: t('jobs.delete'), destructive: true, onPress: () => confirmDelete(j.title, () => void deleteJob(j.id).then(reload)) },
        ]
      : [
          { label: t('more_menu.report'), onPress: () => setReporting({ kind: j.pageKind, id: j.pageId, name: pageName(j) }) },
          { label: t('more_menu.block'), destructive: true, onPress: () => block({ kind: j.pageKind, id: j.pageId, name: pageName(j) }, [j.pageId], reload) },
        ];

  const JobCard = ({ j, own }: { j: Job; own: boolean }) => (
    <Card style={{ marginBottom: spacing.md, gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Badge label={t(`jobs.role_${j.role}`)} color={colors.primary} />
        <Row style={{ gap: spacing.sm }}>
          {j.status === 'closed' ? <Badge label={t('jobs.closed')} color={colors.textMuted} /> : null}
          <MoreMenu title={j.title} actions={actionsFor(j, own)} size={20} />
        </Row>
      </Row>
      <Text style={font.h3}>{j.title}</Text>
      <Pressable onPress={() => router.push(j.pageKind === 'studio' ? `/studio/${j.pageId}` : `/photographer/${j.pageId}`)}>
        <Text style={[font.label, { color: colors.primary }]}>{pageName(j)}</Text>
      </Pressable>
      {j.region || j.shootDate || j.pay ? (
        <Muted>{[j.region, j.shootDate, j.pay].filter(Boolean).join(' · ')}</Muted>
      ) : null}
      {j.details ? <Text style={font.body}>{j.details}</Text> : null}
      {own ? (
        <Button title={t('more_menu.edit')} variant="secondary" small icon="create-outline" onPress={() => setEditing(j)} />
      ) : (
        <>
          <WhatsAppButton
            page={{ kind: j.pageKind, id: j.pageId, hasWhatsapp: true }}
            title={t('jobs.apply_on_whatsapp')}
            message={t('jobs.whatsapp_message', { title: j.title })}
          />
          <Pressable onPress={() => setReporting({ kind: j.pageKind, id: j.pageId, name: pageName(j) })} hitSlop={8}>
            <Muted style={{ textAlign: 'center' }}>{t('jobs.report')}</Muted>
          </Pressable>
        </>
      )}
    </Card>
  );

  const open = (jobs.data ?? []).filter((j) => !myIds.has(j.id));
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg }}
      refreshControl={<RefreshControl refreshing={jobs.isFetching} onRefresh={reload} />}
    >
      <Muted style={{ marginBottom: spacing.md }}>{t('jobs.intro')}</Muted>
      {canPost ? (
        <Button title={t('jobs.post_a_job')} icon="add-circle-outline" onPress={() => router.push('/jobs/new')} style={{ marginBottom: spacing.lg }} />
      ) : (
        <Muted style={{ marginBottom: spacing.lg }}>{t('jobs.need_page')}</Muted>
      )}
      {mine.data?.length ? (
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[font.h3, { marginBottom: spacing.sm }]}>{t('jobs.my_posts')}</Text>
          {mine.data.map((j) => <JobCard key={j.id} j={j} own />)}
        </View>
      ) : null}
      <Text style={[font.h3, { marginBottom: spacing.sm }]}>{t('jobs.open_jobs')}</Text>
      {jobs.isError ? (
        <Empty icon="cloud-offline-outline" title={t('jobs.not_loaded')} action={<Button title={t('jobs.try_again')} small onPress={reload} />} />
      ) : open.length === 0 && !jobs.isLoading ? (
        <Empty icon="briefcase-outline" title={t('jobs.none')} text={t('jobs.none_text')} />
      ) : (
        open.map((j) => <JobCard key={j.id} j={j} own={false} />)
      )}
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
      <EditSheet
        visible={!!editing}
        title={t('more_menu.edit')}
        fields={editing ? [
          { key: 'title', label: t('more_menu.title'), value: editing.title },
          { key: 'pay', label: t('more_menu.pay'), value: editing.pay ?? '' },
          { key: 'details', label: t('gear.details'), value: editing.details ?? '', multiline: true },
        ] : []}
        onSave={async (v) => {
          if (editing) await updateJob(editing.id, { title: v.title, details: v.details, pay: v.pay });
          reload();
        }}
        onClose={() => setEditing(null)}
      />
    </ScrollView>
  );
}
