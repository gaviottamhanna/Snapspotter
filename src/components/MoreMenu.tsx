import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Pressable } from 'react-native';
import { t } from '../i18n';
import { colors } from '../theme';

export type MenuAction = { label: string; onPress: () => void; destructive?: boolean };

/**
 * The ⋮ button (owner, 22 Dec 2026): on anything a person posted, its owner can edit or delete it,
 * and everyone else can report it.
 */
export function MoreMenu({ title, actions, size = 22 }: { title?: string; actions: MenuAction[]; size?: number }) {
  if (!actions.length) return null;
  const open = () =>
    Alert.alert(title ?? '', undefined, [
      ...actions.map((a) => ({ text: a.label, onPress: a.onPress, style: a.destructive ? ('destructive' as const) : ('default' as const) })),
      { text: t('safety.cancel'), style: 'cancel' as const },
    ]);
  return (
    <Pressable onPress={open} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('more_menu.label')} style={{ padding: 4 }}>
      <Ionicons name="ellipsis-vertical" size={size} color={colors.text} />
    </Pressable>
  );
}

/** Asks before a delete that can't be undone. */
export function confirmDelete(name: string, onYes: () => void) {
  Alert.alert(t('more_menu.delete_q'), name, [
    { text: t('safety.cancel'), style: 'cancel' },
    { text: t('more_menu.delete'), style: 'destructive', onPress: onYes },
  ]);
}
