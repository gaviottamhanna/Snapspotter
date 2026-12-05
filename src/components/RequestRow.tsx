import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../theme';
import type { BookingRequest } from '../types';
import { formatDay, Muted, Row, StatusBadge } from './ui';
import { Photo } from './Photo';
import { tOpt } from '../i18n';

export function RequestRow({ r }: { r: BookingRequest }) {
  return (
    <Pressable
      onPress={() => router.push(`/requests/${r.id}`)}
      style={{ flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}
    >
      <Photo uri={r.targetImage} thumb style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surface }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={font.h3} numberOfLines={1}>
          {r.direction === 'received' ? r.fromName : r.targetName}
        </Text>
        <Muted>
          {tOpt(r.serviceType)} · {formatDay(r.date)}
        </Muted>
        <Row>
          <StatusBadge status={r.status} />
          {r.offer ? <Text style={font.label}>${r.offer.price}</Text> : null}
        </Row>
      </View>
    </Pressable>
  );
}
