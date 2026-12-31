import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, FlatList, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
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
  onDelete,
}: {
  images: string[];
  start: number;
  onClose: () => void;
  watermark?: string | null;
  /** Owner (31 Dec 2026): admins remove a photo they don't like from the full-screen view. */
  onDelete?: (index: number) => Promise<void>;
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              {images.length > 1 ? (
                <Text style={[font.body, { color: colors.white, fontWeight: '600' }]}>{`${index + 1} / ${images.length}`}</Text>
              ) : null}
              {onDelete ? (
                <Pressable
                  onPress={() =>
                    Alert.alert(t('photo_viewer.admin_title'), undefined, [
                      {
                        text: t('photo_viewer.remove'),
                        style: 'destructive',
                        onPress: () =>
                          Alert.alert(t('photo_viewer.remove_confirm'), t('photo_viewer.remove_note'), [
                            { text: t('photo_viewer.cancel'), style: 'cancel' },
                            {
                              text: t('photo_viewer.remove'),
                              style: 'destructive',
                              onPress: () =>
                                onDelete(index)
                                  .then(onClose)
                                  .catch((e) => Alert.alert(t('photo_viewer.remove_failed'), e instanceof Error ? e.message : String(e))),
                            },
                          ]),
                      },
                      { text: t('photo_viewer.cancel'), style: 'cancel' },
                    ])
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t('photo_viewer.admin_title')}
                  hitSlop={12}
                  style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="ellipsis-horizontal" size={22} color={colors.white} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
