import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { t, tOpt } from '../i18n';
import { startingPrice, type Agency } from '../lib/agencies';
import { colors, font, radius, spacing } from '../theme';
import { Avatar, Badge, Button, Carousel, Muted, PremiumTick, Row } from './ui';

/** An agency in the Agencies list (owner, 13 Dec 2026). */
export function AgencyCard({ a }: { a: Agency }) {
  const open = () => router.push(`/agency/${a.id}`);
  const from = startingPrice(a);
  return (
    <View style={{ marginBottom: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
      {a.photos.length ? (
        <Pressable onPress={open}>
          <Carousel images={a.photos.slice(0, 5)} height={220} rounded={false} />
        </Pressable>
      ) : null}
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Pressable onPress={open}>
          <Row>
            <Avatar uri={a.logoUrl ?? undefined} name={a.name} size={44} />
            <View style={{ flex: 1 }}>
              <Row style={{ gap: 4 }}>
                <Text style={[font.h3, { flexShrink: 1 }]} numberOfLines={1}>{a.name}</Text>
                {a.tick ? <PremiumTick size={16} /> : null}
              </Row>
              <Muted>{a.region ? tOpt(a.region) : t('agency.badge')}</Muted>
            </View>
          </Row>
        </Pressable>
        {a.services.length ? (
          <Row style={{ flexWrap: 'wrap' }}>
            {a.services.slice(0, 4).map((s) => <Badge key={s} label={t(`agency.svc_${s}`)} color={colors.accent} />)}
          </Row>
        ) : null}
        <Text style={font.label}>
          {a.packages.length ? t('agency.packages_count', { count: a.packages.length }) : t('agency.no_packages')}
          {from != null ? ` · ${t('agency.from', { price: from })}` : ''}
        </Text>
        <Button title={t('agency.view_packages')} variant="secondary" small onPress={open} />
      </View>
    </View>
  );
}
