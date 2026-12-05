import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Empty, Field, Muted, Row, Screen, Section } from '../src/components/ui';
import { t } from '../src/i18n';
import { BUILT_IN_ALIASES, matchesQuery } from '../src/lib/searchText';
import { useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';

/** Admin → Search names: other spellings and names (Arabizi, Arabic, French…) that search should understand. */
export default function AdminAliases() {
  const store = useStore();
  const [alias, setAlias] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  useQuery({ queryKey: ['search-aliases'], queryFn: store.loadSearchAliases, enabled: store.isAdmin });
  const added = store.searchAliases;
  const builtIn = useMemo(() => BUILT_IN_ALIASES.filter((a) => !filter || matchesQuery(`${a.alias} ${a.target}`, filter)), [filter]);
  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;

  const add = async () => {
    setBusy(true);
    const res = await store.addSearchAlias(alias, target);
    setBusy(false);
    if (!res.ok) return Alert.alert(t('admin_aliases.not_added'), res.error);
    setAlias('');
    setTarget('');
  };

  return (
    <Screen>
      <Muted>{t('admin_aliases.intro')}</Muted>
      <Card style={{ gap: spacing.sm, marginTop: spacing.md }}>
        <Field label={t('admin_aliases.alias')} value={alias} onChangeText={setAlias} placeholder="Raouché, 3anjar, الروشة" autoCapitalize="none" />
        <Field label={t('admin_aliases.target')} value={target} onChangeText={setTarget} placeholder="pigeon rocks" autoCapitalize="none" />
        <Muted>{t('admin_aliases.target_help')}</Muted>
        <Button title={t('admin_aliases.add')} loading={busy} disabled={busy || !alias.trim() || !target.trim()} onPress={add} />
      </Card>

      <Section title={t('admin_aliases.added', { count: added.length })}>
        {added.length ? (
          added.map((a) => (
            <Row key={a.id} style={{ paddingVertical: 8, gap: spacing.sm }}>
              <Text style={[font.body, { flex: 1 }]}>{`${a.alias} → ${a.target}`}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('admin_aliases.remove', { alias: a.alias })}
                hitSlop={10}
                onPress={() =>
                  Alert.alert(t('admin_aliases.remove', { alias: a.alias }), undefined, [
                    { text: t('safety.cancel'), style: 'cancel' },
                    { text: t('admin_aliases.remove_short'), style: 'destructive', onPress: () => void store.deleteSearchAlias(a.id) },
                  ])
                }
              >
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </Row>
          ))
        ) : (
          <Muted>{t('admin_aliases.none')}</Muted>
        )}
      </Section>

      <Section title={t('admin_aliases.built_in', { count: BUILT_IN_ALIASES.length })}>
        <Field value={filter} onChangeText={setFilter} placeholder={t('admin_aliases.filter')} autoCapitalize="none" />
        <View style={{ marginTop: spacing.sm }}>
          {builtIn.map((a) => (
            <Text key={a.alias} style={[font.small, { paddingVertical: 3 }]}>{`${a.alias} → ${a.target}`}</Text>
          ))}
        </View>
      </Section>
    </Screen>
  );
}
