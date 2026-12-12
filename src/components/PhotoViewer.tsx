import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { FlatList, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { colors, font, spacing } from '../theme';
import { Photo, ProtectedPhoto } from './Photo';

/**
 * Owner (12 Dec 2026): tapping a photo opens it full screen, and you swipe to the next one.
 * `watermark` (a pro's photos): keeps them protected here too.
 */
export function PhotoViewer({
  images,
  start,
  onClose,
  watermark,
}: {
  images: string[];
  start: number;
  onClose: () => void;
  watermark?: string | null;
}) {
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(start);
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <FlatList
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(u, i) => u + i}
          onMomentumScrollEnd={(e) => setIndex(Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width))}
          renderItem={({ item }) =>
            watermark !== undefined ? (
              <ProtectedPhoto uri={item} watermark={watermark} fit="contain" style={{ width, height, backgroundColor: '#000' }} />
            ) : (
              <Photo uri={item} fit="contain" style={{ width, height, backgroundColor: '#000' }} />
            )
          }
        />
        <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0 }} pointerEvents="box-none">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md }} pointerEvents="box-none">
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('photo_viewer.close')}
              hitSlop={12}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={24} color={colors.white} />
            </Pressable>
            {images.length > 1 ? (
              <Text style={[font.body, { color: colors.white, fontWeight: '600' }]}>{`${index + 1} / ${images.length}`}</Text>
            ) : null}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
