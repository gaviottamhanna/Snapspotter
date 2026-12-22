import { useQuery } from '@tanstack/react-query';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Alert, Linking, Text, View, useWindowDimensions } from 'react-native';
import { Photo } from '../../src/components/Photo';
import { WhatsAppButton } from '../../src/components/contact';
import { SafetyActions } from '../../src/components/Safety';
import { ReviewsSection } from '../../src/components/Reviews';
import { Avatar, Badge, Body, Button, Card, Empty, ListItem, Muted, Row, Screen, Section } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { agencyContact, agencyErrorKey, getAgency, packagePrice, reviewAgency } from '../../src/lib/agencies';
import { openInstagram } from '../../src/lib/contact';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

/** An agency's page: services, packages (each with its own WhatsApp button), work examples. */
export default function AgencyPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { authUid, isAdmin } = useStore();
  const { width } = useWindowDimensions();
  const q = useQuery({ queryKey: ['agency', id], queryFn: () => getAgency(String(id)) });
  const a = q.data;
  if (q.isLoading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  if (!a) return <Empty icon="megaphone-outline" title={t('agency.not_found')} />;
  const own = !!authUid && a.ownerId === authUid;
  const tile = (width - spacing.lg * 2 - spacing.xs) / 2;
  const number = () =>
    agencyContact(a.id).catch((e) => {
      Alert.alert(t('agency.failed'), t(agencyErrorKey(e)));
      return undefined;
    });
  const review = (approve: boolean) =>
    reviewAgency(a.id, approve).then(() => { void q.refetch(); }, (e) => Alert.alert(t('agency.failed'), t(agencyErrorKey(e))));

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: a.name }} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Avatar uri={a.logoUrl ?? undefined} name={a.name} size={80} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={font.h2}>{a.name}</Text>
          <Muted>{t('agency.badge')}{a.region ? ` · ${tOpt(a.region)}` : ''}</Muted>
          {a.status !== 'published' ? <Badge label={t(`agency.status_${a.status}`)} color={a.status === 'pending' ? colors.warning : colors.danger} /> : null}
          {a.paused ? <Badge label={t('agency.paused')} color={colors.textMuted} /> : null}
        </View>
      </Row>

      {a.services.length ? (
        <Row style={{ flexWrap: 'wrap', marginTop: spacing.md }}>
          {a.services.map((s) => <Badge key={s} label={t(`agency.svc_${s}`)} color={colors.accent} />)}
        </Row>
      ) : null}
      {a.about ? <Body style={{ marginTop: spacing.md }}>{a.about}</Body> : null}

      {isAdmin && a.status === 'pending' ? (
        <Row style={{ marginTop: spacing.lg, gap: spacing.sm }}>
          <Button title={t('agency.approve')} icon="checkmark" onPress={() => review(true)} style={{ flex: 1 }} />
          <Button title={t('agency.decline')} variant="secondary" icon="close" onPress={() => review(false)} style={{ flex: 1 }} />
        </Row>
      ) : null}
      {own ? (
        <Button title={t('agency.edit')} variant="secondary" icon="create-outline" onPress={() => router.push('/pro/agency')} style={{ marginTop: spacing.lg }} />
      ) : null}

      <Section title={t('agency.packages')}>
        {!a.packages.length ? (
          <Muted>{t('agency.no_packages')}</Muted>
        ) : (
          <View style={{ gap: spacing.md }}>
            {a.packages.map((p, i) => (
              <Card key={p.name + i} style={{ gap: spacing.sm }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={[font.h3, { flex: 1 }]}>{p.name}</Text>
                  <Text style={[font.h3, { color: colors.primary }]}>{packagePrice(p)}</Text>
                </Row>
                {p.includes ? <Body>{p.includes}</Body> : null}
                {!own && a.status === 'published' ? (
                  <WhatsAppButton title={t('agency.choose_package')} message={t('agency.whatsapp_package', { name: a.name, pkg: p.name })} getNumber={number} />
                ) : null}
              </Card>
            ))}
          </View>
        )}
      </Section>

      {!own && a.status === 'published' ? (
        <View style={{ marginTop: spacing.lg }}>
          <WhatsAppButton title={t('agency.contact')} message={t('agency.whatsapp_general', { name: a.name })} getNumber={number} />
        </View>
      ) : null}

      {a.instagram || a.website ? (
        <Section title={t('creator_id.social')}>
          {a.instagram ? <ListItem icon="logo-instagram" title={`@${a.instagram}`} onPress={() => openInstagram(a.instagram)} /> : null}
          {a.website ? <ListItem icon="globe-outline" title={a.website.replace(/^https:\/\//, '')} onPress={() => Linking.openURL(a.website)} /> : null}
        </Section>
      ) : null}

      {a.photos.length ? (
        <Section title={t('creator_id.work_examples')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {a.photos.map((uri, i) => (
              <Photo key={uri + i} uri={uri} style={{ width: tile, height: tile, borderRadius: radius.sm, backgroundColor: colors.surface }} />
            ))}
          </View>
        </Section>
      ) : null}

      {/* Owner (22 Dec 2026): stars for agencies too. */}
      {a.status === 'published' ? <ReviewsSection kind="agency" id={a.id} name={a.name} isOwner={own} /> : null}
      {!own ? <SafetyActions target={{ kind: 'agency', id: a.id, name: a.name }} afterBlock={() => router.back()} /> : null}
    </Screen>
  );
}

