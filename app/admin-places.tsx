import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Button, Card, Empty, Field, Muted, Row, Screen } from '../src/components/ui';
import * as remote from '../src/lib/remote';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';
import { t, tOpt } from '../src/i18n';

/** Admin: find a place by name and open it to edit. */
export default function AdminPlaces() {
  const store = useStore();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<remote.AdminPlaceRow[]>([]);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    (q: string) => {
      if (!backendEnabled || !store.isAdmin) return;
      setLoading(true);
      setError(undefined);
      remote
        .adminSearchPlaces(q)
        .then(setRows)
        .catch((e) => setError(e instanceof Error ? e.message : String(e)))
        .finally(() => setLoading(false));
    },
    [store.isAdmin],
  );
  useFocusEffect(useCallback(() => load(text), [load])); // eslint-disable-line react-hooks/exhaustive-deps

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (!backendEnabled) return <Empty icon="cloud-offline-outline" title={t('admin_places.title')} text={t('admin_pages.needs_backend')} />;

  return (
    <Screen edges={[]}>
      <Field
        label={t('admin_places.search')}
        placeholder={t('admin_places.search_hint')}
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => load(text)}
        returnKeyType="search"
      />
      <Button title={t('admin_places.find')} icon="search" small onPress={() => load(text)} />

      {error ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={[font.label, { color: colors.danger }]}>{t('admin.could_not_load_admin_data')}</Text>
          <Muted>{error}</Muted>
        </Card>
      ) : null}
      {loading && !rows.length ? <Muted style={{ marginTop: spacing.lg }}>{t('admin.loading')}</Muted> : null}
      {!loading && !rows.length && !error ? <Muted style={{ marginTop: spacing.lg }}>{t('admin_places.none')}</Muted> : null}

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {rows.map((p) => (
          <Pressable key={p.id} onPress={() => router.push({ pathname: '/admin-place-edit', params: { id: p.id } })}>
            <Card>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text style={font.h3}>{p.name}</Text>
                  <Muted>
                    {p.type ? tOpt(p.type) : ''}
                    {p.region ? ` · ${tOpt(p.region)}` : ''}
                  </Muted>
                </View>
                {p.hidden ? (
                  <Badge label={t('admin_places.hidden')} color={colors.danger} />
                ) : p.status !== 'live' ? (
                  <Badge label={p.status.replace('_', ' ')} color={colors.warning} />
                ) : null}
              </Row>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
