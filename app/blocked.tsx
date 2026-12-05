import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { Avatar, Button, Card, Empty, Muted, Screen } from '../src/components/ui';
import { isolate, t } from '../src/i18n';
import type { BlockedPerson } from '../src/lib/remote';
import { useStore } from '../src/store/AppStore';
import { font, spacing } from '../src/theme';
import { formatDate } from '../src/components/ui';

/** Account → Blocked people: everyone I blocked, with Unblock. */
export default function Blocked() {
  const store = useStore();
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const load = useCallback(() => {
    void store.listBlocked().then(setPeople);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.blocked]);
  useEffect(load, [load]);

  const unblock = (p: BlockedPerson) =>
    Alert.alert(t('safety.unblock_title', { name: p.name }), t('safety.unblock_text'), [
      { text: t('safety.cancel'), style: 'cancel' },
      {
        text: t('safety.unblock'),
        onPress: async () => {
          if (!(await store.unblock(p.userId))) Alert.alert(t('safety.unblock_failed'));
        },
      },
    ]);

  if (!people) return <ActivityIndicator style={{ marginTop: spacing.xxl }} />;
  if (!people.length) return <Empty icon="ban-outline" title={t('safety.blocked_none')} />;
  return (
    <Screen edges={[]}>
      {people.map((p) => (
        <Card key={p.userId || p.name} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm }}>
          <Avatar name={p.name} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={font.label}>{p.name}</Text>
            <Muted>{t('safety.blocked_on', { date: isolate(formatDate(p.blockedAt)) })}</Muted>
          </View>
          <Button small variant="secondary" title={t('safety.unblock')} disabled={!p.userId} onPress={() => unblock(p)} />
        </Card>
      ))}
    </Screen>
  );
}
