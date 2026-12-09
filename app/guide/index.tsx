import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GuideCard } from '../../src/components/StoriesBar';
import { ChipSelect, Empty, Muted, Screen, Title } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { GUIDE_KINDS, listArticles, type GuideKind } from '../../src/lib/guide';
import { backendEnabled } from '../../src/lib/supabase';
import { spacing } from '../../src/theme';

/** Photo guide: every published article, filtered by kind. */
export default function Guide() {
  const [kind, setKind] = useState<GuideKind | null>(null);
  const { data = [], isLoading } = useQuery({ queryKey: ['guide'], queryFn: () => listArticles(), enabled: backendEnabled, staleTime: 10 * 60e3 });
  const list = kind ? data.filter((a) => a.kind === kind) : data;
  return (
    <Screen>
      <Title sub={t('guide.sub')}>{t('guide.title')}</Title>
      <View style={{ marginBottom: spacing.lg }}>
        <ChipSelect options={GUIDE_KINDS} value={kind} onChange={setKind} labelOf={(k) => t(`guide.kind_${k}`)} />
      </View>
      {isLoading ? <ActivityIndicator /> : !list.length ? (
        <Empty icon="book-outline" title={t('guide.empty')} text={t('guide.empty_text')} />
      ) : (
        <View style={{ gap: spacing.md }}>{list.map((a) => <GuideCard key={a.id} a={a} />)}</View>
      )}
      {!backendEnabled ? <Muted>{t('guide.offline')}</Muted> : null}
    </Screen>
  );
}
