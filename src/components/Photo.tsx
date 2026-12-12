import { Image, ImageStyle } from 'expo-image';
import React, { useState } from 'react';
import { Platform, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { thumbOf } from '../lib/images';
import type { Watermark } from '../types';
import { colors } from '../theme';

/**
 * Network photo with memory + disk caching, so photos seen once still show offline and
 * are not downloaded again on slow mobile data.
 * `thumb`: load the small version (lists, grids, avatars); falls back to the full photo
 * if a thumbnail is missing.
 */
export function Photo({
  uri,
  thumb,
  style,
  accessibilityLabel,
  blur,
  fit = 'cover',
}: {
  uri: string | undefined | null;
  /** 'contain' shows the whole photo (full-screen viewer). */
  fit?: 'cover' | 'contain';
  thumb?: boolean;
  /** Blur radius, e.g. for photos flagged by the automatic check. */
  blur?: number;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}) {
  const [failedThumb, setFailedThumb] = useState(false);
  const src = thumb && !failedThumb ? thumbOf(uri) : uri ?? undefined;
  return (
    <Image
      source={src ? { uri: src } : undefined}
      style={[{ backgroundColor: colors.surface }, style]}
      contentFit={fit}
      cachePolicy="memory-disk"
      transition={150}
      recyclingKey={src}
      blurRadius={blur || undefined}
      accessibilityLabel={accessibilityLabel}
      onError={() => {
        if (thumb && !failedThumb && src !== uri) setFailedThumb(true);
      }}
    />
  );
}

/**
 * A pro's portfolio photo (PLAN.md Section 9 "Protect pros' photos"): the optional watermark on top,
 * and a cover over the image so it can't be dragged out or saved with right-click / long-press
 * (phones have no save menu on app images; the cover handles the web).
 */
export function ProtectedPhoto({ watermark, style, ...props }: React.ComponentProps<typeof Photo> & { watermark?: string | null }) {
  const flat = StyleSheet.flatten(style) ?? {};
  const small = typeof flat.width === 'number' && flat.width < 200;
  return (
    <View style={[style as StyleProp<ViewStyle>, { overflow: 'hidden' }]}>
      <Photo {...props} style={StyleSheet.absoluteFill} />
      <View
        testID="photo-cover"
        style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : null]}
        // Web: no "Save image as…" menu and no dragging the picture out.
        {...(Platform.OS === 'web' ? ({ onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(), draggable: false } as object) : {})}
        pointerEvents="box-only"
      />
      {watermark ? (
        <Text
          pointerEvents="none"
          numberOfLines={1}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{
            position: 'absolute',
            right: small ? 4 : 10,
            bottom: small ? 3 : 8,
            maxWidth: '90%',
            color: '#FFFFFFCC',
            fontSize: small ? 9 : 14,
            fontWeight: '700',
            textShadowColor: '#000A',
            textShadowRadius: 3,
            textShadowOffset: { width: 0, height: 1 },
          }}
        >
          {`© ${watermark}`}
        </Text>
      ) : null}
    </View>
  );
}

/** The text of a page's watermark: its name, "SnapSpotter", or none. */
export const watermarkText = (w: Watermark | undefined, name: string): string | null => (w === 'name' ? name : w === 'snapspotter' ? 'SnapSpotter' : null);
