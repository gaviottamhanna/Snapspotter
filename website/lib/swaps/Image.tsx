import React from 'react';
import { Image as Base, useWindowDimensions, type ImageProps } from 'react-native';
import { t } from '@/i18n';
import { WIDE } from '../layout';

/** Explore's own logo is left out on a computer: the top menu already shows it. */
export default function Image(props: ImageProps) {
  const { width } = useWindowDimensions();
  if (width >= WIDE && props.accessibilityLabel === t('tabs_explore.snapspotter')) return null;
  return <Base {...props} />;
}
