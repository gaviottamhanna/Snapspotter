import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import type { Creator, Photographer, Place, Rating, SavedKind, Studio } from '../types';
import { RatingLine } from './Reviews';
import { Avatar, Badge, Button, Carousel, Muted, Row, formatPrice, withLbp, NameLine } from './ui';
import { Photo } from './Photo';
import { t, tJoin, tOpt } from '../i18n';
import { placeName } from '../lib/localized';
import { shortCount } from '../lib/followers';

export function SaveButton({ kind, id, light }: { kind: SavedKind; id: string; light?: boolean }) {
  const { isSaved, toggleSave } = useStore();
  const saved = isSaved(kind, id);
  return (
    <Pressable
      accessibilityLabel={saved ? t('c_cards.remove_from_saved') : t('c_cards.save')}
      hitSlop={10}
      onPress={() => toggleSave(kind, id)}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: light ? 'rgba(0,0,0,0.35)' : colors.surface,
      }}
    >
      <Ionicons
        name={saved ? 'bookmark' : 'bookmark-outline'}
        size={20}
        color={saved ? colors.primary : light ? colors.white : colors.text}
      />
    </Pressable>
  );
}

/** Instagram-style feed card used on Explore. */
export function PlaceFeedCard({ place }: { place: Place }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Pressable onPress={() => router.push(`/place/${place.id}`)}>
        <Carousel images={place.images.map((i) => i.url)} height={420} />
      </Pressable>
      <View style={{ position: 'absolute', top: 12, end: 12 }}>
        <SaveButton kind="place" id={place.id} light />
      </View>
      <View style={{ position: 'absolute', top: 12, start: 12, flexDirection: 'row', gap: 6 }}>
        {place.hiddenGem ? <Tag label={t('c_cards.hidden_gem')} icon="diamond" color={colors.gold} textColor={colors.accent} /> : null}
        {place.isNew ? <Tag label={t('c_cards.new')} icon="sparkles" color={colors.primary} /> : null}
      </View>
      <Pressable onPress={() => router.push(`/place/${place.id}`)} style={{ paddingTop: spacing.md, paddingHorizontal: spacing.xs }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[font.h3, { flex: 1 }]} numberOfLines={1}>
            {placeName(place)}
          </Text>
          <Text style={[font.label, { color: place.price.kind === 'free' ? colors.success : colors.text }]}>
            {formatPrice(place.price)}
          </Text>
        </Row>
        <Muted>
          {tJoin([place.region, place.type])}
          {place.isRental ? t('c_cards.for_rent') : ''}
        </Muted>
        <RatingLine rating={place.rating} />
      </Pressable>
    </View>
  );
}

function Tag({ label, icon, color, textColor = colors.white }: { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; textColor?: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: color,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: radius.pill,
      }}
    >
      <Ionicons name={icon} size={12} color={textColor} />
      <Text style={[font.label, { color: textColor, fontSize: 12 }]}>{label}</Text>
    </View>
  );
}

/** Compact horizontal card for lists and search. */
export function CompactCard({
  image,
  title,
  subtitle,
  meta,
  onPress,
  saveKind,
  saveId,
  verified,
  pro,
  premium,
  rating,
}: {
  image?: string;
  verified?: boolean;
  pro?: boolean;
  premium?: boolean;
  rating?: Rating;
  title: string;
  subtitle: string;
  meta?: string;
  onPress: () => void;
  saveKind?: SavedKind;
  saveId?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: spacing.md,
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Photo uri={image} thumb style={{ width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.surface }} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <NameLine name={title} verified={verified} pro={pro} premium={premium} style={font.h3} />
        <Muted>{subtitle}</Muted>
        <RatingLine rating={rating} />
        {meta ? <Text style={[font.label, { marginTop: 4 }]}>{meta}</Text> : null}
      </View>
      {saveKind && saveId ? <SaveButton kind={saveKind} id={saveId} /> : null}
    </Pressable>
  );
}

export const photographerPrice = (p: Photographer) =>
  p.startingPrice ? withLbp(t('price.from', { amount: p.startingPrice }), p.startingPrice) : t('price.ask_quote');

export function PhotographerCard({ p }: { p: Photographer }) {
  return (
    <View style={{ marginBottom: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
      <Pressable onPress={() => router.push(`/photographer/${p.id}`)}>
        <Carousel images={p.portfolio.slice(0, 5)} height={240} rounded={false} />
      </Pressable>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Row>
          <Avatar uri={p.avatar} name={p.name} size={40} />
          <View style={{ flex: 1 }}>
            <NameLine name={p.name} verified={p.verified} pro={p.pro} premium={p.premium} style={font.h3} />
            <Muted>{tJoin(p.regions, ' · ')}</Muted>
            <RatingLine rating={p.rating} />
          </View>
          <SaveButton kind="photographer" id={p.id} />
        </Row>
        <Row style={{ flexWrap: 'wrap' }}>
          {p.specialties.map((s) => (
            <Badge key={s} label={tOpt(s)} color={colors.accent} />
          ))}
        </Row>
        <Text style={font.label}>{photographerPrice(p)}</Text>
        <Row>
          <Button title={t('c_cards.view_portfolio')} variant="secondary" style={{ flex: 1 }} small onPress={() => router.push(`/photographer/${p.id}`)} />
          <Button
            title={t('c_cards.send_inquiry')}
            style={{ flex: 1 }}
            small
            onPress={() => router.push({ pathname: '/request/new', params: { kind: 'photographer', id: p.id } })}
          />
        </Row>
      </View>
    </View>
  );
}

export const studioPrice = (s: Studio) =>
  s.offersSessions && s.sessionPrice
    ? withLbp(t('c_cards.sessions_from', { amount: s.sessionPrice }), s.sessionPrice)
    : s.offersRental && s.rentalPricePerHour
      ? withLbp(t('price.from_hour', { amount: s.rentalPricePerHour }), s.rentalPricePerHour)
      : t('price.ask');

/** Big card for the "Book a studio" list (owner, 12 Dec 2026). */
export function StudioCard({ s }: { s: Studio }) {
  const open = () => router.push(`/studio/${s.id}`);
  return (
    <View style={{ marginBottom: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
      <Pressable onPress={open}>
        <Carousel images={s.images.slice(0, 5)} height={240} rounded={false} />
      </Pressable>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Row>
          <Avatar uri={s.images[0]} name={s.name} size={40} />
          <View style={{ flex: 1 }}>
            <NameLine name={s.name} verified={s.verified} pro={s.pro} premium={s.premium} style={font.h3} />
            <Muted>{tOpt(s.region)}</Muted>
            <RatingLine rating={s.rating} />
          </View>
          <SaveButton kind="studio" id={s.id} />
        </Row>
        <Row style={{ flexWrap: 'wrap' }}>
          {s.offersSessions ? <Badge label={t('c_cards.photo_sessions')} color={colors.accent} /> : null}
          {s.offersRental ? <Badge label={t('c_cards.space_rental')} color={colors.accent} /> : null}
        </Row>
        <Text style={font.label}>{studioPrice(s)}</Text>
        <Row>
          <Button title={t('c_cards.view_studio')} variant="secondary" style={{ flex: 1 }} small onPress={open} />
          <Button
            title={t('c_cards.send_inquiry')}
            style={{ flex: 1 }}
            small
            onPress={() => router.push({ pathname: '/request/new', params: { kind: s.offersSessions || !s.offersRental ? 'studio_session' : 'studio_rental', id: s.id } })}
          />
        </Row>
      </View>
    </View>
  );
}

export function StudioCompact({ s }: { s: Studio }) {
  const services = [s.offersSessions && t('c_cards.photo_sessions'), s.offersRental && t('c_cards.space_rental')].filter(Boolean).join(' · ');
  // Owner (12 Dec 2026): a studio shows its photo session price first, the rental price only without one.
  const price = studioPrice(s);
  return (
    <CompactCard
      image={s.images[0]}
      title={s.name}
      verified={s.verified}
      pro={s.pro}
      premium={s.premium}
      rating={s.rating}
      subtitle={t('c_cards.text', { region: tOpt(s.region), services: services })}
      meta={price}
      onPress={() => router.push(`/studio/${s.id}`)}
      saveKind="studio"
      saveId={s.id}
    />
  );
}

/** Big card for the Influencers list in Book a Shoot (owner, 12 Dec 2026). */
export function CreatorCard({ c }: { c: Creator }) {
  const { user } = useStore();
  const open = () => router.push(`/creator/${c.id}`);
  // Same rule as the creator's page: photographers and studios invite influencers to collaborate.
  const canInvite = c.openToCollab && !!user && (user.roles.includes('photographer') || user.roles.includes('studio'));
  return (
    <View style={{ marginBottom: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
      <Pressable onPress={open}>
        <Carousel images={(c.samples.length ? c.samples : c.avatar ? [c.avatar] : []).slice(0, 5)} height={240} rounded={false} />
      </Pressable>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Row>
          <Avatar uri={c.avatar} name={c.name} size={40} />
          <View style={{ flex: 1 }}>
            <NameLine name={c.name} verified={c.verified} premium={c.tick} style={font.h3} />
            <Muted>
              {tOpt(c.region)}
              {c.instagramFollowers != null || c.tiktokFollowers != null
                ? ` · ${t('creator_id.followers_n', { n: shortCount((c.instagramFollowers ?? 0) + (c.tiktokFollowers ?? 0)) })}`
                : ''}
            </Muted>
            <RatingLine rating={c.rating} />
          </View>
          <SaveButton kind="creator" id={c.id} />
        </Row>
        <Row style={{ flexWrap: 'wrap' }}>
          {c.contentTypes.map((x) => (
            <Badge key={x} label={tOpt(x)} color={colors.accent} />
          ))}
        </Row>
        {c.openToCollab ? <Text style={font.label}>{t('c_cards.open_to_collaborations')}</Text> : null}
        <Row>
          <Button title={t('c_cards.view_profile')} variant="secondary" style={{ flex: 1 }} small onPress={open} />
          {canInvite ? (
            <Button title={t('creator_id.invite_to_collaborate')} style={{ flex: 1 }} small onPress={() => router.push({ pathname: '/request/new', params: { kind: 'collaboration', id: c.id } })} />
          ) : null}
        </Row>
      </View>
    </View>
  );
}

export function CreatorCompact({ c }: { c: Creator }) {
  return (
    <CompactCard
      image={c.avatar || c.samples[0]}
      title={c.name}
      verified={c.verified}
      rating={c.rating}
      subtitle={t('c_cards.text_2', { region: tOpt(c.region), join: tJoin(c.contentTypes, ', ') })}
      meta={c.openToCollab ? t('c_cards.open_to_collaborations') : undefined}
      onPress={() => router.push(`/creator/${c.id}`)}
      saveKind="creator"
      saveId={c.id}
    />
  );
}
