import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, View } from 'react-native';
import { Badge, Button, ChipSelect, Empty, Field, Muted, Row, Screen, Title } from '../src/components/ui';
import { t } from '../src/i18n';
import { deleteArticle, draftArticle, draftErrorKey, GUIDE_KINDS, listArticles, saveArticle, uploadCover, type Article, type ArticleInput, type GuideKind } from '../src/lib/guide';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

const blank = (): ArticleInput => ({
  kind: 'tip', titleEn: '', titleAr: '', bodyEn: '', bodyAr: '', country: '', coverUrl: null, coverCredit: '', linkUrl: '', deadline: '', status: 'draft',
});

/** Admin → Photo guide: write articles (or ask the AI for a first draft), check them, publish. */
export default function AdminGuide() {
  const store = useStore();
  const qc = useQueryClient();
  const { data = [], isLoading, refetch } = useQuery({ queryKey: ['guide-admin'], queryFn: () => listArticles(true), enabled: store.isAdmin });
  const [edit, setEdit] = useState<ArticleInput | null>(null);

  if (!store.isAdmin) return <Screen><Empty icon="lock-closed-outline" title={t('admin_guide.admins_only')} /></Screen>;
  const done = () => { setEdit(null); refetch(); qc.invalidateQueries({ queryKey: ['guide'] }); };
  if (edit) return <Editor value={edit} onDone={done} onCancel={() => setEdit(null)} />;

  return (
    <Screen>
      <Title sub={t('admin_guide.sub')}>{t('admin_guide.title')}</Title>
      <Button title={t('admin_guide.new')} icon="add" onPress={() => setEdit(blank())} />
      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {isLoading ? <ActivityIndicator /> : !data.length ? <Muted>{t('admin_guide.none')}</Muted> : data.map((a) => (
          <Pressable key={a.id} onPress={() => setEdit({ ...a })} style={{ padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, gap: 4 }}>
            <Row style={{ gap: spacing.sm, alignItems: 'center' }}>
              <Badge label={t(`guide.kind_${a.kind}`)} />
              <Badge label={a.status === 'published' ? t('admin_guide.published') : t('guide.draft')} color={a.status === 'published' ? colors.primary : colors.danger} />
            </Row>
            <Text style={font.label}>{a.titleEn}</Text>
            <Text style={font.body}>{a.titleAr}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

function Editor({ value, onDone, onCancel }: { value: ArticleInput & Partial<Pick<Article, 'id'>>; onDone: () => void; onCancel: () => void }) {
  const store = useStore();
  const [a, setA] = useState(value);
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState<'' | 'ai' | 'save' | 'cover'>('');
  const set = (p: Partial<ArticleInput>) => setA((x) => ({ ...x, ...p }));

  const draft = async () => {
    if (topic.trim().length < 3) return;
    setBusy('ai');
    try {
      const d = await draftArticle(topic.trim(), a.kind);
      set({ titleEn: d.title_en, bodyEn: d.body_en, titleAr: d.title_ar, bodyAr: d.body_ar, linkUrl: d.link_url ?? a.linkUrl });
      Alert.alert(t('admin_guide.draft_ready'), t('admin_guide.draft_ready_text'));
    } catch (e) {
      Alert.alert(t('admin_guide.ai_title'), t(draftErrorKey(e)));
    } finally {
      setBusy('');
    }
  };

  const cover = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (res.canceled || !res.assets[0] || !store.authUid) return;
    setBusy('cover');
    try { set({ coverUrl: await uploadCover(store.authUid, res.assets[0].uri) }); } catch { Alert.alert(t('admin_guide.save_failed')); } finally { setBusy(''); }
  };

  const ok = a.titleEn.trim().length >= 3 && a.titleAr.trim().length >= 3 && a.bodyEn.trim().length >= 20 && a.bodyAr.trim().length >= 20
    && (!a.linkUrl || /^https:\/\//.test(a.linkUrl.trim())) && (!a.deadline || /^\d{4}-\d{2}-\d{2}$/.test(a.deadline.trim()));

  const save = async (status: 'draft' | 'published') => {
    setBusy('save');
    try { await saveArticle({ ...a, status }); onDone(); } catch (e) { Alert.alert(t('admin_guide.save_failed'), e instanceof Error ? e.message : ''); } finally { setBusy(''); }
  };
  const remove = () => Alert.alert(t('admin_guide.delete_q'), undefined, [
    { text: t('gems.cancel'), style: 'cancel' },
    { text: t('admin_guide.delete'), style: 'destructive', onPress: async () => { await deleteArticle(a.id!).catch(() => null); onDone(); } },
  ]);

  return (
    <Screen>
      <Title>{a.id ? t('admin_guide.edit') : t('admin_guide.new')}</Title>
      <ChipSelect options={GUIDE_KINDS} value={a.kind} onChange={(k: GuideKind | null) => k && set({ kind: k })} allowNone={false} labelOf={(k) => t(`guide.kind_${k}`)} />

      <View style={{ marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
        <Text style={[font.label, { marginBottom: 6 }]}>{t('admin_guide.ai_title')}</Text>
        <Field value={topic} onChangeText={setTopic} placeholder={t('admin_guide.topic_hint')} />
        <Button title={t('admin_guide.ai_draft')} icon="sparkles-outline" variant="secondary" onPress={draft} loading={busy === 'ai'} disabled={!!busy || topic.trim().length < 3} />
        <Muted style={{ marginTop: spacing.sm }}>{t('admin_guide.ai_check')}</Muted>
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Field label={t('admin_guide.title_en')} value={a.titleEn} onChangeText={(v) => set({ titleEn: v })} maxLength={140} />
        <Field label={t('admin_guide.body_en')} value={a.bodyEn} onChangeText={(v) => set({ bodyEn: v })} multiline maxLength={6000} />
        <Field label={t('admin_guide.title_ar')} value={a.titleAr} onChangeText={(v) => set({ titleAr: v })} maxLength={140} style={{ textAlign: 'right', writingDirection: 'rtl' }} />
        <Field label={t('admin_guide.body_ar')} value={a.bodyAr} onChangeText={(v) => set({ bodyAr: v })} multiline maxLength={6000} style={{ textAlign: 'right', writingDirection: 'rtl' }} />
        <Field label={t('admin_guide.country')} value={a.country ?? ''} onChangeText={(v) => set({ country: v })} maxLength={60} />
        <Field label={t('admin_guide.link')} value={a.linkUrl ?? ''} onChangeText={(v) => set({ linkUrl: v })} autoCapitalize="none" keyboardType="url" hint={t('admin_guide.link_hint')} />
        <Field label={t('admin_guide.deadline')} value={a.deadline ?? ''} onChangeText={(v) => set({ deadline: v })} placeholder="2027-03-31" autoCapitalize="none" />
        {a.coverUrl ? <Image source={{ uri: a.coverUrl }} style={{ width: '100%', height: 180, borderRadius: radius.md, marginBottom: spacing.sm }} /> : null}
        <Button title={a.coverUrl ? t('admin_guide.change_cover') : t('admin_guide.add_cover')} icon="image-outline" variant="ghost" onPress={cover} loading={busy === 'cover'} />
        <Field label={t('admin_guide.cover_credit')} value={a.coverCredit ?? ''} onChangeText={(v) => set({ coverCredit: v })} hint={t('admin_guide.cover_hint')} maxLength={200} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button title={t('admin_guide.publish')} icon="checkmark" onPress={() => save('published')} loading={busy === 'save'} disabled={!ok || !!busy} />
        <Button title={t('admin_guide.save_draft')} variant="secondary" onPress={() => save('draft')} disabled={!ok || !!busy} />
        {a.id ? <Button title={t('admin_guide.delete')} variant="danger" onPress={remove} disabled={!!busy} /> : null}
        <Button title={t('gems.cancel')} variant="ghost" onPress={onCancel} />
      </View>
    </Screen>
  );
}
