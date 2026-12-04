import { Image, ImageStyle } from 'expo-image';
import React, { useState } from 'react';
import { StyleProp } from 'react-native';
import { thumbOf } from '../lib/images';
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
}: {
  uri: string | undefined | null;
  thumb?: boolean;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}) {
  const [failedThumb, setFailedThumb] = useState(false);
  const src = thumb && !failedThumb ? thumbOf(uri) : uri ?? undefined;
  return (
    <Image
      source={src ? { uri: src } : undefined}
      style={[{ backgroundColor: colors.surface }, style]}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={150}
      recyclingKey={src}
      accessibilityLabel={accessibilityLabel}
      onError={() => {
        if (thumb && !failedThumb && src !== uri) setFailedThumb(true);
      }}
    />
  );
}
