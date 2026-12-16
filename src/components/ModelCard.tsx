import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { t, tOpt } from '../i18n';
import { ageOf, type Model } from '../lib/models';
import { colors, font, radius, spacing } from '../theme';
import { Badge, Carousel, Muted, Row } from './ui';

/** A model in the Models list (owner, 16 Dec 2026). */
export function ModelCard({ m }: { m: Model }) {
  const open = () => router.push(`/model/${m.id}`);
  const images = [m.photoUrl, ...m.photos].filter((u): u is string => !!u).slice(0, 5);
  const facts = [t(`model.gender_${m.gender}`), t('model.age_n', { age: ageOf(m.birthYear) }), m.heightCm ? t('model.height_n', { cm: m.heightCm }) : null, m.region ? tOpt(m.region) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable onPress={open} accessibilityRole="button" style={{ marginBottom: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
      {images.length ? <Carousel images={images} height={300} rounded={false} /> : null}
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Text style={font.h3} numberOfLines={1}>{m.name}</Text>
        <Muted>{facts}</Muted>
        {m.types.length ? (
          <Row style={{ flexWrap: 'wrap' }}>
            {m.types.slice(0, 4).map((s) => <Badge key={s} label={t(`model.type_${s}`)} color={colors.accent} />)}
          </Row>
        ) : null}
        {m.rateFromUsd != null ? <Text style={font.label}>{t('model.from', { price: m.rateFromUsd })}</Text> : null}
      </View>
    </Pressable>
  );
}
