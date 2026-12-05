import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { t } from '../i18n';
import { colors, spacing } from '../theme';
import { Muted, Row, formatDay } from './ui';

/**
 * One series per day (views, sign-ups…): thin bars, rounded tops, 2px gaps, no legend (the
 * section title names it). Tap a bar to read its day and value; the last day shows first.
 * `valueText` is an i18n key taking {{day}} and {{count}}.
 */
export function DayBars({ data, valueText, label }: { data: { day: string; value: number }[]; valueText: string; label: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const height = 96;
  const shown = picked ?? data.length - 1;
  return (
    <View>
      <Muted style={{ marginBottom: spacing.xs }}>{data[shown] ? t(valueText, { day: formatDay(data[shown].day), count: data[shown].value }) : ''}</Muted>
      {/* Time runs left to right in both languages, like the date axis under it. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 2, direction: 'ltr' }} accessibilityLabel={label}>
        {data.map((d, i) => (
          <Pressable key={d.day} onPress={() => setPicked(i)} hitSlop={{ top: 8, bottom: 8 }} style={{ flex: 1, height, justifyContent: 'flex-end' }}>
            <View
              style={{
                height: Math.max(2, (d.value / max) * height),
                backgroundColor: i === shown ? colors.primaryDark : colors.primary,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                opacity: d.value ? 1 : 0.25,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <Row style={{ justifyContent: 'space-between', marginTop: 4, direction: 'ltr' }}>
        <Muted>{data[0] ? formatDay(data[0].day) : ''}</Muted>
        <Muted>{data.length ? formatDay(data[data.length - 1].day) : ''}</Muted>
      </Row>
    </View>
  );
}
