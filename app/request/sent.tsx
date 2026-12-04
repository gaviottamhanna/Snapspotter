import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from '../../src/components/ui';
import { colors, font, spacing } from '../../src/theme';

export default function RequestSent() {
  const { name } = useLocalSearchParams<{ name: string }>();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: colors.background }}>
      <Ionicons name="checkmark-circle" size={84} color={colors.success} />
      <Text style={font.h1}>Request sent</Text>
      <Body style={{ textAlign: 'center' }}>
        {name} will reply with a price and availability. You'll find it in My Requests and Messages.
      </Body>
      <Button title="View my requests" style={{ alignSelf: 'stretch', marginTop: spacing.lg }} onPress={() => router.replace('/requests')} />
      <Button title="Back to Explore" variant="ghost" onPress={() => router.dismissTo('/explore')} />
    </View>
  );
}
