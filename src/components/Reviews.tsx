import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { t } from '../i18n';
import type { Rating, Review, ReviewPageKind } from '../lib/remote';
import { useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { ReportSheet } from './Safety';
import { Button, Card, Field, Muted, Row, Section, formatDate } from './ui';

const GOLD = '#F5A623';

/** Five stars, filled to the rating (halves rounded). */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const r = Math.round(value * 2) / 2;
  return (
    <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={t('reviews.stars_label', { rating: value.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={r >= i ? 'star' : r >= i - 0.5 ? 'star-half' : 'star-outline'} size={size} color={GOLD} />
      ))}
    </View>
  );
}

/** "★ 4.8 (12)" for cards; nothing when there are no reviews yet. */
export function RatingLine({ rating, size = 13 }: { rating?: Rating; size?: number }) {
  if (!rating?.count) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }} accessibilityLabel={t('reviews.summary', { rating: rating.average.toFixed(1), count: rating.count })}>
      <Ionicons name="star" size={size} color={GOLD} />
      <Text style={[font.small, { color: colors.text, fontWeight: '600' }]}>{rating.average.toFixed(1)}</Text>
      <Text style={[font.small, { color: colors.textMuted }]}>({rating.count})</Text>
    </View>
  );
}

function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.sm }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={t('reviews.give_stars', { count: i })} hitSlop={6} onPress={() => onChange(i)}>
          <Ionicons name={value >= i ? 'star' : 'star-outline'} size={34} color={GOLD} />
        </Pressable>
      ))}
    </View>
  );
}

function ReviewForm({ initial, onSave, onCancel }: { initial?: Review; onSave: (rating: number, text: string) => Promise<void>; onCancel: () => void }) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [text, setText] = useState(initial?.text ?? '');
  const [busy, setBusy] = useState(false);
  return (
    <Card style={{ marginBottom: spacing.md }}>
      <Text style={font.label}>{initial ? t('reviews.edit_title') : t('reviews.write_title')}</Text>
      <StarInput value={rating} onChange={setRating} />
      <Field placeholder={t('reviews.text_hint')} value={text} onChangeText={setText} multiline maxLength={2000} />
      <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.md }}>{t('reviews.public_note')}</Muted>
      <Row style={{ gap: spacing.sm }}>
        <Button small variant="ghost" style={{ flex: 1 }} title={t('safety.cancel')} onPress={onCancel} />
        <Button
          small
          style={{ flex: 1 }}
          title={t('reviews.publish')}
          disabled={!rating}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await onSave(rating, text);
            setBusy(false);
          }}
        />
      </Row>
    </Card>
  );
}

function ReplyForm({ onSend, onCancel }: { onSend: (text: string) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ marginTop: spacing.sm }}>
      <Field placeholder={t('reviews.reply_hint')} value={text} onChangeText={setText} multiline maxLength={2000} />
      <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.sm }}>{t('reviews.reply_once')}</Muted>
      <Row style={{ gap: spacing.sm }}>
        <Button small variant="ghost" style={{ flex: 1 }} title={t('safety.cancel')} onPress={onCancel} />
        <Button
          small
          style={{ flex: 1 }}
          title={t('reviews.send_reply')}
          disabled={!text.trim()}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await onSend(text);
            setBusy(false);
          }}
        />
      </Row>
    </View>
  );
}

type Sort = 'newest' | 'highest' | 'lowest';
const SORTS: readonly Sort[] = ['newest', 'highest', 'lowest'];

/**
 * Reviews on a page: average, list (newest / highest / lowest), write or edit my review,
 * the owner's one reply, report a review.
 */
export function ReviewsSection({ kind, id, name, isOwner }: { kind: ReviewPageKind; id: string; name: string; isOwner?: boolean }) {
  const store = useStore();
  const qc = useQueryClient();
  const key = ['reviews', kind, id, store.reviews.length];
  const reviews = useQuery({ queryKey: key, queryFn: () => store.loadReviews(kind, id) });
  const allowed = useQuery({ queryKey: ['can-review', kind, id, !!store.user?.verified], queryFn: () => store.canReview(kind, id), enabled: !isOwner });
  const [writing, setWriting] = useState(false);
  const [replying, setReplying] = useState<string | null>(null);
  const [reporting, setReporting] = useState<Review | null>(null);
  const [sort, setSort] = useState<Sort>('newest');

  const list = reviews.data ?? [];
  const mine = list.find((r) => r.mine);
  const count = list.length;
  const average = count ? list.reduce((a, r) => a + r.rating, 0) / count : 0;
  const sorted = [...list].sort((a, b) =>
    sort === 'highest' ? b.rating - a.rating || b.createdAt - a.createdAt : sort === 'lowest' ? a.rating - b.rating || b.createdAt - a.createdAt : b.createdAt - a.createdAt,
  );
  const reload = () => qc.invalidateQueries({ queryKey: ['reviews', kind, id] });

  const save = async (rating: number, text: string) => {
    const res = await store.saveReview(kind, id, rating, text, mine?.id);
    if (!res.ok) return Alert.alert(t('reviews.not_saved'), res.error);
    setWriting(false);
    await reload();
  };
  const remove = (r: Review) =>
    Alert.alert(t('reviews.delete_title'), undefined, [
      { text: t('safety.cancel'), style: 'cancel' },
      {
        text: t('reviews.delete'),
        style: 'destructive',
        onPress: async () => {
          const res = await store.deleteReview(r.id);
          if (!res.ok) return Alert.alert(t('reviews.not_saved'), res.error);
          await reload();
        },
      },
    ]);
  const reply = async (r: Review, text: string) => {
    const res = await store.replyToReview(r.id, text);
    if (!res.ok) return Alert.alert(t('reviews.not_saved'), res.error);
    setReplying(null);
    await reload();
  };

  return (
    <Section title={t('reviews.title')}>
      {count ? (
        <Row style={{ gap: spacing.sm, marginBottom: spacing.md }}>
          <Text style={[font.h2, { color: colors.text }]}>{average.toFixed(1)}</Text>
          <View>
            <Stars value={average} size={16} />
            <Muted>{t('reviews.count', { count })}</Muted>
          </View>
        </Row>
      ) : (
        <Muted style={{ marginBottom: spacing.md }}>{t('reviews.none')}</Muted>
      )}

      {!isOwner && !mine && !writing ? (
        allowed.data ? (
          <Button small variant="secondary" icon="star-outline" title={t('reviews.write')} style={{ marginBottom: spacing.md }} onPress={() => setWriting(true)} />
        ) : allowed.isFetched && store.user?.verified ? (
          <Muted style={{ marginBottom: spacing.md }}>{t('reviews.contact_first', { name })}</Muted>
        ) : null
      ) : null}
      {writing ? <ReviewForm initial={mine} onSave={save} onCancel={() => setWriting(false)} /> : null}

      {count > 1 ? (
        <Row style={{ gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          {SORTS.map((s) => (
            <Pressable key={s} onPress={() => setSort(s)} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: sort === s ? colors.text : colors.surface }}>
              <Text style={[font.small, { color: sort === s ? colors.white : colors.text }]}>{t(`reviews.sort_${s}`)}</Text>
            </Pressable>
          ))}
        </Row>
      ) : null}

      {sorted.map((r) => (
        <View key={r.id} style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={font.label}>{r.mine ? t('reviews.you') : r.authorName || t('reviews.deleted_user')}</Text>
            <Muted>{formatDate(r.createdAt)}</Muted>
          </Row>
          <Stars value={r.rating} />
          {r.text ? <Text style={[font.body, { marginTop: 4 }]}>{r.text}</Text> : null}
          {r.updatedAt - r.createdAt > 60_000 ? <Muted>{t('reviews.edited')}</Muted> : null}
          {r.reply ? (
            <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.surface }}>
              <Text style={font.label}>{t('reviews.reply_from', { name })}</Text>
              <Text style={font.body}>{r.reply}</Text>
            </View>
          ) : null}
          <Row style={{ gap: spacing.md, marginTop: 4 }}>
            {r.mine ? (
              <>
                <Button small variant="ghost" title={t('reviews.edit')} onPress={() => setWriting(true)} />
                <Button small variant="ghost" title={t('reviews.delete')} onPress={() => remove(r)} />
              </>
            ) : (
              <>
                {isOwner && !r.reply && replying !== r.id ? <Button small variant="ghost" icon="arrow-undo-outline" title={t('reviews.reply')} onPress={() => setReplying(r.id)} /> : null}
                <Button small variant="ghost" icon="flag-outline" title={t('safety.report')} onPress={() => setReporting(r)} />
              </>
            )}
          </Row>
          {replying === r.id ? <ReplyForm onSend={(text) => reply(r, text)} onCancel={() => setReplying(null)} /> : null}
        </View>
      ))}
      <ReportSheet
        target={reporting ? { kind: 'review', id: reporting.id, name: reporting.authorName || t('reviews.deleted_user') } : null}
        onClose={() => setReporting(null)}
        alsoHide={[]}
      />
    </Section>
  );
}
