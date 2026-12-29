/** FlatList for the list screens (GRID in metro.config.js): vertical lists become card grids on a computer. */
import React from 'react';
import { FlatList as Base, View, useWindowDimensions, type FlatListProps } from 'react-native';
import { spacing } from '@/theme';
import { WIDE } from '../layout';

type Props<T> = FlatListProps<T> & { ref?: React.Ref<never> };

export default function FlatList<T>(props: Props<T>) {
  const { width } = useWindowDimensions();
  const columns = props.horizontal || width < 640 ? 1 : width < WIDE ? 2 : 3;
  if (columns === 1) return <Base {...props} />;
  const { renderItem, data } = props;
  const count = data?.length ?? 0;
  const rest = count % columns;
  return (
    <Base
      {...props}
      key={`grid${columns}`}
      numColumns={columns}
      columnWrapperStyle={{ gap: spacing.xl }}
      renderItem={(info) => (
        <>
          <View style={{ flex: 1, minWidth: 0 }}>{renderItem?.(info)}</View>
          {/* Keeps the cards of a short last row as wide as the others. */}
          {rest && info.index === count - 1 ? Array.from({ length: columns - rest }, (_, i) => <View key={i} style={{ flex: 1 }} />) : null}
        </>
      )}
    />
  );
}
