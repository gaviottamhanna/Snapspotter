import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Image, Linking, Share, Text, View } from 'react-native';
import { articleBody, articleTitle } from '../../src/components/StoriesBar';
import { Badge, Body, Button, Empty, formatDate, Muted, Screen } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { daysLeft, getArticle } from '../../src/lib/guide';
import { colors, font, radius, spacing } from '../../src/theme';

/** One photo guide article in the app's language. */
export default function Article() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: a, isLoading } = useQuery({ queryKey: ['guide', id], queryFn: () => getArticle(id!), enabled: !!id });
  if (isLoading) return <Screen><ActivityIndicator /></Screen>;
  if (!a) return <Screen><Empty icon="book-outline" title={t('guide.not_found')} /></Screen>;
  const left = daysLeft(a.deadline);
  return (
    <Screen>
      {a.coverUrl ? (
        <View style={{ marginBottom: spacing.md }}>
          <Image source={{ uri: a.coverUrl }} style={{ width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.surface }} />
          {a.coverCredit ? <Muted style={{ marginTop: 4 }}>{t('guide.photo_by', { credit: a.coverCredit })}</Muted> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginBottom: spacing.sm }}>
        <Badge label={t(`guide.kind_${a.kind}`)} />
        {a.country ? <Badge label={a.country} color={colors.accent} /> : null}
        {a.status === 'draft' ? <Badge label={t('guide.draft')} color={colors.danger} /> : null}
      </View>
      <Text style={[font.h2, { marginBottom: spacing.xs }]}>{articleTitle(a)}</Text>
      {a.publishedAt ? <Muted style={{ marginBottom: spacing.md }}>{formatDate(a.publishedAt)}</Muted> : null}
      {a.deadline ? (
        <Text style={[font.label, { color: left !== null && left >= 0 ? colors.danger : colors.textMuted, marginBottom: spacing.md }]}>
          {left !== null && left >= 0 ? t('guide.deadline_left', { date: a.deadline, count: left }) : t('guide.deadline_passed', { date: a.deadline })}
        </Text>
      ) : null}
      <Body style={{ marginBottom: spacing.lg }}>{articleBody(a)}</Body>
      <View style={{ gap: spacing.sm }}>
        {a.linkUrl ? <Button title={t('guide.open_link')} icon="open-outline" onPress={() => Linking.openURL(a.linkUrl!)} /> : null}
        <Button title={t('guide.share')} icon="share-outline" variant="secondary" onPress={() => Share.share({ message: `${articleTitle(a)}\n\n${articleBody(a).slice(0, 400)}…\n\nSnapSpotter` })} />
      </View>
    </Screen>
  );
}
