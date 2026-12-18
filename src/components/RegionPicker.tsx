import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { dirIcon, isRTL, t, tOpt } from '../i18n';
import { searchTowns, townsOf, type PickedTown } from '../lib/towns';
import { colors, font, radius, spacing } from '../theme';
import { REGIONS, isGovernorate, type Region } from '../types';
import { styles } from './ui';

/** The town's name in the app's language. */
export const townName = (town: PickedTown) => (isRTL ? town.ar : town.en);

type Row =
  | { kind: 'all' }
  | { kind: 'region'; region: Region; count: number }
  | { kind: 'town'; town: PickedTown; showDistrict: boolean }
  | { kind: 'districtAll'; region: Region };

/**
 * "Choose a region": governorates, their districts, and every town and village of each district,
 * with a search box (owner, 18 Dec 2026: "all the villages of every kaza", Lebanon only).
 */
export function RegionPicker({
  visible,
  title,
  onPick,
  onClose,
  allLabel,
}: {
  visible: boolean;
  title: string;
  /** A region (town null), a town (with its district), or null for all of Lebanon. */
  onPick: (region: Region | null, town: PickedTown | null) => void;
  onClose: () => void;
  allLabel?: string;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Region | null>(null);

  const rows: Row[] = useMemo(() => {
    if (q.trim()) {
      const regions = REGIONS.filter((r) => `${r} ${tOpt(r)}`.toLowerCase().includes(q.trim().toLowerCase()));
      return [
        ...regions.map((r) => ({ kind: 'region' as const, region: r, count: townsOf(r).length })),
        ...searchTowns(q).map((town) => ({ kind: 'town' as const, town, showDistrict: true })),
      ];
    }
    if (open) {
      const towns = townsOf(open).sort((a, b) => townName(a).localeCompare(townName(b), isRTL ? 'ar' : 'en'));
      return [{ kind: 'districtAll' as const, region: open }, ...towns.map((town) => ({ kind: 'town' as const, town, showDistrict: false }))];
    }
    return [{ kind: 'all' as const }, ...REGIONS.map((r) => ({ kind: 'region' as const, region: r, count: townsOf(r).length }))];
  }, [q, open]);

  const close = () => {
    setQ('');
    setOpen(null);
    onClose();
  };
  const pick = (region: Region | null, town: PickedTown | null) => {
    onPick(region, town);
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.sheetBackdrop} onPress={close} />
      <View style={[styles.sheet, { maxHeight: '80%' }]}>
        {open && !q ? (
          <Pressable onPress={() => setOpen(null)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
            <Ionicons name={dirIcon('chevron-back')} size={18} color={colors.primary} />
            <Text style={[font.label, { color: colors.primary }]}>{t('towns.back')}</Text>
          </Pressable>
        ) : null}
        <Text style={[font.h3, { marginBottom: spacing.md }]}>{open && !q ? tOpt(open) : title}</Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: colors.surface,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.md,
            height: 42,
            marginBottom: spacing.sm,
          }}
        >
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('towns.search')}
            placeholderTextColor={colors.textMuted}
            autoCorrect={false}
            style={[font.body, { flex: 1, color: colors.text, textAlign: isRTL ? 'right' : 'left', paddingVertical: 0 }]}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('towns.clear')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <FlatList
          key={open && !q ? `d:${open}` : 'list'}
          data={rows}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={30}
          keyExtractor={(r, i) => (r.kind === 'town' ? `t:${r.town.district}:${r.town.en}:${i}` : r.kind === 'region' ? `r:${r.region}` : r.kind)}
          ListEmptyComponent={<Text style={[font.body, { color: colors.textMuted, paddingVertical: spacing.lg }]}>{t('towns.none')}</Text>}
          ListFooterComponent={<Text style={[font.small, { color: colors.textMuted, paddingVertical: spacing.md }]}>{t('towns.credit')}</Text>}
          renderItem={({ item }) => {
            if (item.kind === 'all') {
              return (
                <Pressable style={styles.sheetItem} onPress={() => pick(null, null)}>
                  <Text style={font.body}>{allLabel ?? t('c_ui.all_of_lebanon')}</Text>
                </Pressable>
              );
            }
            if (item.kind === 'districtAll') {
              return (
                <Pressable style={styles.sheetItem} onPress={() => pick(item.region, null)}>
                  <Text style={[font.label, { fontSize: 15 }]}>{t('towns.all_district', { district: tOpt(item.region) })}</Text>
                </Pressable>
              );
            }
            if (item.kind === 'town') {
              return (
                <Pressable style={styles.sheetItem} onPress={() => pick(item.town.district, item.town)}>
                  <Text style={font.body}>{townName(item.town)}</Text>
                  {item.showDistrict ? <Text style={[font.small, { color: colors.textMuted }]}>{tOpt(item.town.district)}</Text> : null}
                </Pressable>
              );
            }
            const group = isGovernorate(item.region);
            return (
              <View style={[styles.sheetItem, { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 }]}>
                <Pressable style={{ flex: 1, paddingVertical: 14 }} onPress={() => pick(item.region, null)}>
                  <Text style={group ? [font.label, { fontSize: 15 }] : [font.body, { paddingStart: spacing.lg, color: colors.textMuted }]}>{tOpt(item.region)}</Text>
                </Pressable>
                {item.count ? (
                  <Pressable
                    onPress={() => {
                      setQ('');
                      setOpen(item.region);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${tOpt(item.region)}: ${t('towns.villages', { count: item.count })}`}
                    hitSlop={8}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 14, paddingStart: spacing.md }}
                  >
                    <Text style={[font.small, { color: colors.primary }]}>{t('towns.villages', { count: item.count })}</Text>
                    <Ionicons name={dirIcon('chevron-forward')} size={16} color={colors.primary} />
                  </Pressable>
                ) : null}
              </View>
            );
          }}
        />
      </View>
    </Modal>
  );
}
