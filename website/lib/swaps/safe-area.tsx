/** On a computer the map's search bar and cards sit in a side panel instead of across the whole screen. */
import { usePathname } from 'expo-router';
import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView as Base, type SafeAreaViewProps } from 'react-native-safe-area-context';
import { useWide } from '../layout';

export * from 'react-native-safe-area-context';

export function SafeAreaView(props: SafeAreaViewProps) {
  const wide = useWide();
  const path = usePathname();
  const floating = wide && (path === '/map' || path === '/photo-map') && StyleSheet.flatten(props.style)?.position === 'absolute';
  return <Base {...props} style={floating ? [props.style, { left: 0, right: undefined, width: 480 }] : props.style} />;
}
