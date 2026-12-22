import React from 'react';
import { View } from 'react-native';
import { colors } from '../theme';

/** A small green dot: something new (owner, 22 Dec 2026). */
export function Dot({ size = 10 }: { size?: number }) {
  return <View accessibilityLabel="new" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.success }} />;
}
