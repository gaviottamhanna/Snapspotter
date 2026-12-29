import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { dirIcon, isRTL, t } from '@/i18n';
import { colors, font, spacing } from '@/theme';
import { Photo, ProtectedPhoto } from '@/components/Photo';
import { say } from '../../../lib/strings';

/** Full-screen photos with arrows, keyboard keys and swiping. */
export function PhotoViewer({ images, start, onClose, watermark }: { images: string[]; start: number; onClose: () => void; watermark?: string | null }) {
  const [index, setIndex] = useState(start);
  const go = (d: number) => setIndex((i) => (i + d + images.length) % images.length);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(isRTL ? -1 : 1);
      if (e.key === 'ArrowLeft') go(isRTL ? 1 : -1);
    };
    let x = 0;
    const down = (e: TouchEvent) => (x = e.touches[0].clientX);
    const up = (e: TouchEvent) => {
      const d = e.changedTouches[0].clientX - x;
      if (Math.abs(d) > 50) go((d < 0 ? 1 : -1) * (isRTL ? -1 : 1));
    };
    window.addEventListener('keydown', key);
    window.addEventListener('touchstart', down);
    window.addEventListener('touchend', up);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchend', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images.length]);
  const uri = images[index];
  const box = { flex: 1, backgroundColor: '#000' };
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {watermark !== undefined ? <ProtectedPhoto uri={uri} watermark={watermark} fit="contain" style={box} /> : <Photo uri={uri} fit="contain" style={box} />}
        <View style={{ position: 'absolute', top: spacing.md, left: spacing.md, right: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Round icon="close" label={t('photo_viewer.close')} onPress={onClose} />
          {images.length > 1 ? <Text style={[font.label, { color: colors.white }]}>{`${index + 1} / ${images.length}`}</Text> : null}
        </View>
        {images.length > 1 ? (
          <>
            <View style={{ position: 'absolute', top: '50%', start: spacing.md, marginTop: -22 }}>
              <Round icon={dirIcon('chevron-back')} label={say('previous')} onPress={() => go(-1)} />
            </View>
            <View style={{ position: 'absolute', top: '50%', end: spacing.md, marginTop: -22 }}>
              <Round icon={dirIcon('chevron-forward')} label={say('next')} onPress={() => go(1)} />
            </View>
          </>
        ) : null}
      </View>
    </Modal>
  );
}

function Round({ icon, label, onPress }: { icon: 'close' | 'chevron-back' | 'chevron-forward'; label: string; onPress: () => void }) {
  return (
    <Pressable role="button" accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={24} color={colors.white} />
    </Pressable>
  );
}
