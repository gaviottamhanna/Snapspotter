/** The app's building blocks, with browser versions of the photo carousel and the bottom lists. */
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Carousel as PhoneCarousel, Empty as PhoneEmpty, PickerSheet as PhonePicker, styles } from '../../../../src/components/ui';
import { Photo, ProtectedPhoto } from '@/components/Photo';
import { PhotoViewer } from '@/components/PhotoViewer';
import { dirIcon, isRTL, t, tOpt } from '@/i18n';
import { colors, font, radius, spacing } from '@/theme';
import { useStore } from '@/store/AppStore';
import { useWide } from '../../../lib/layout';
import { say } from '../../../lib/strings';

export * from '../../../../src/components/ui';

/**
 * Owner, 30 Dec 2026: a list nobody has joined yet invites people to make their page.
 * When there are pages and only the filters leave nothing, the app's own message stays.
 */
export function Empty(props: React.ComponentProps<typeof PhoneEmpty>) {
  const { user, photographers, studios, creators } = useStore();
  const film = (p: { category?: string }) => p.category === 'filmmaking';
  const lists = [
    { title: t('tabs_photographers.no_photographers_match'), invite: say('first_photographer'), any: photographers.some((p) => !film(p)) },
    { title: t('filmmaking.none_match'), invite: say('first_filmmaker'), any: photographers.some(film) },
    { title: t('tabs_photographers.no_studios_match'), invite: say('first_studio'), any: studios.length > 0 },
    { title: t('tabs_photographers.no_influencers_match'), invite: say('first_influencer'), any: creators.length > 0 },
    { title: t('agency.none_match'), invite: say('first_agency'), any: false },
    { title: t('model.none_match'), invite: say('first_model'), any: false },
  ];
  const list = lists.find((l) => l.title === props.title);
  if (!list || list.any || props.action) return <PhoneEmpty {...props} />;
  return (
    <PhoneEmpty
      icon={props.icon}
      title={list.invite}
      text={say('pro_text')}
      action={<View style={{ marginTop: spacing.md }}><Button title={say('pro_button')} onPress={() => router.push(user?.verified ? '/account' : '/signup')} /></View>}
    />
  );
}

type CarouselProps = React.ComponentProps<typeof PhoneCarousel>;

export function Carousel(props: CarouselProps) {
  const wide = useWide();
  if (!props.images.length) return <PhoneCarousel {...props} />;
  // The big carousel at the top of a page becomes a photo wall on a computer.
  if (wide && props.viewer && props.images.length > 1) return <Wall {...props} />;
  return <Slides {...props} />;
}

function Picture({ uri, watermark, style }: { uri: string; watermark?: string | null; style: object }) {
  return watermark !== undefined ? <ProtectedPhoto uri={uri} watermark={watermark} style={style} /> : <Photo uri={uri} style={style} />;
}

function Slides({ images, height, rounded = true, onIndexChange, watermark, viewer }: CarouselProps) {
  const [w, setW] = useState(0);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const mouse = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches;
  const go = (d: number) => {
    const i = Math.max(0, Math.min(images.length - 1, index + d));
    list.current?.scrollTo({ x: (isRTL ? -1 : 1) * i * w, animated: true });
  };
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: rounded ? radius.lg : 0, overflow: 'hidden', backgroundColor: colors.surface }}>
      <ScrollView
        ref={list}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const i = w ? Math.round(Math.abs(e.nativeEvent.contentOffset.x) / w) : 0;
          if (i !== index) {
            setIndex(i);
            onIndexChange?.(i);
          }
        }}
      >
        {images.map((uri, i) => {
          // Photos further along load when the person gets near them.
          const photo = Math.abs(i - index) <= 1 ? <Picture uri={uri} watermark={watermark} style={{ width: w, height, backgroundColor: colors.surface }} /> : <View style={{ width: w, height }} />;
          return viewer ? (
            <Pressable key={uri + i} onPress={() => setOpen(i)} accessibilityRole="imagebutton" accessibilityLabel={t('photo_viewer.open')}>
              {photo}
            </Pressable>
          ) : (
            <View key={uri + i}>{photo}</View>
          );
        })}
      </ScrollView>
      {mouse && images.length > 1 ? (
        <>
          {index > 0 ? <Arrow side="start" onPress={() => go(-1)} /> : null}
          {index < images.length - 1 ? <Arrow side="end" onPress={() => go(1)} /> : null}
        </>
      ) : null}
      {images.length > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {images.slice(0, 12).map((_, i) => (
            <View key={i} style={[styles.dot, i === index && { backgroundColor: colors.white, width: 14 }]} />
          ))}
        </View>
      ) : null}
      {viewer && open !== null ? <PhotoViewer images={images} start={open} watermark={watermark} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

function Arrow({ side, onPress }: { side: 'start' | 'end'; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={say(side === 'start' ? 'previous' : 'next')}
      onPress={(e) => {
        e.stopPropagation(); // the card behind opens the page
        onPress();
      }}
      style={{ position: 'absolute', top: '50%', marginTop: -17, [side]: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={dirIcon(side === 'start' ? 'chevron-back' : 'chevron-forward')} size={18} color={colors.text} />
    </Pressable>
  );
}

/** One large photo and up to four small ones; any of them opens full screen. */
function Wall({ images, height, watermark }: CarouselProps) {
  const [open, setOpen] = useState<number | null>(null);
  const small = images.length >= 5 ? images.slice(1, 5) : images.slice(1, 2);
  const cell = (uri: string, i: number, style: object) => (
    <Pressable key={uri + i} onPress={() => setOpen(i)} accessibilityRole="imagebutton" accessibilityLabel={t('photo_viewer.open')} style={style}>
      <Picture uri={uri} watermark={watermark} style={{ width: '100%', height: '100%' }} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 8, height: Math.max(height, 420), borderRadius: radius.lg, overflow: 'hidden' }}>
      {cell(images[0], 0, { flex: small.length === 1 ? 1.6 : 1 })}
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {small.map((u, i) => cell(u, i + 1, small.length === 1 ? { width: '100%', height: '100%' } : { width: 'calc(50% - 4px)', height: 'calc(50% - 4px)' }))}
      </View>
      {images.length > small.length + 1 ? (
        <Pressable role="button" onPress={() => setOpen(0)} style={{ position: 'absolute', bottom: 14, end: 14, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 9 }}>
          <Text style={font.label}>{say('all_photos', { n: images.length })}</Text>
        </Pressable>
      ) : null}
      {open !== null ? <PhotoViewer images={images} start={open} watermark={watermark} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** Lists of choices open in the middle of the screen on a computer, from the bottom on a phone. */
export function PickerSheet<T extends string>(props: React.ComponentProps<typeof PhonePicker<T>>) {
  const wide = useWide();
  if (!wide) return <PhonePicker {...props} />;
  const { visible, title, options, onPick, onClose, isGroup, allLabel, labelOf } = props;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable accessibilityLabel={t('photo_viewer.close')} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: colors.overlay }} onPress={onClose} />
        <View style={{ width: 440, maxHeight: '70%', backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing.xl }}>
          <Text style={[font.h3, { marginBottom: spacing.sm }]}>{title}</Text>
          <FlatList
            data={['All', ...options]}
            keyExtractor={(x) => x}
            renderItem={({ item }) => {
              const group = item !== 'All' && isGroup?.(item as T);
              return (
                <Pressable
                  role="button"
                  style={styles.sheetItem}
                  onPress={() => {
                    onPick(item === 'All' ? null : (item as T));
                    onClose();
                  }}
                >
                  <Text style={[group ? font.label : font.body, isGroup && !group && item !== 'All' ? { paddingStart: spacing.lg, color: colors.textMuted } : null]}>
                    {item === 'All' ? (allLabel ?? t('c_ui.all_of_lebanon')) : labelOf ? labelOf(item as T) : tOpt(item)}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
