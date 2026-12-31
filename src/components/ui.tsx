import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, font, radius, spacing } from '../theme';
import type { Price } from '../types';
import { Photo, ProtectedPhoto } from './Photo';
import { PhotoViewer } from './PhotoViewer';
import { approxLbp, priceDisplay } from '../lib/price';
import { dirIcon, isRTL, locale, t, tOpt } from '../i18n';

export type IconName = keyof typeof Ionicons.glyphMap;

/* --------------------------------- helpers -------------------------------- */

/** "From $80/hour" → "From $80/hour (≈ 7,160,000 LBP)" when the user turned LBP on in Account. */
export const withLbp = (text: string, usd: number | null | undefined) =>
  priceDisplay.lbpRate && usd ? `${text} (${t('price.lbp_approx', { amount: approxLbp(usd, priceDisplay.lbpRate) })})` : text;

export const formatPrice = (p: Price) => {
  switch (p.kind) {
    case 'free':
      return t('price.free');
    case 'hourly':
      return withLbp(t('price.from_hour', { amount: p.amount }), p.amount);
    case 'daily':
      return withLbp(t('price.from_day', { amount: p.amount }), p.amount);
    default:
      return t('price.ask');
  }
};

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * A day picked for a shoot. New requests store "2026-12-12" and show it in the app language
 * ("Sat 12 Dec" / "السبت 12 كانون الأول"); older requests stored the English text, shown as is.
 */
export function formatDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  return new Date(`${day}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}

/* --------------------------------- layout --------------------------------- */

export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
  underHeader = false,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom')[];
  /** The page's photo is meant to sit under a see-through header (place and studio pages). */
  underHeader?: boolean;
}) {
  const inner = padded ? { padding: spacing.lg, paddingBottom: spacing.xxl * 2 } : undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={edges}>
      {scroll ? (
        // iOS (owner, 30 Dec 2026): the header floats over the page, so without this the top of a page
        // (name, save button) stayed under the back button and bounced back there.
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="never">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={[font.h1, { color: colors.text }]}>{children}</Text>
      {sub ? <Text style={[font.body, { color: colors.textMuted, marginTop: spacing.xs }]}>{sub}</Text> : null}
    </View>
  );
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.xl }}>
      <View style={styles.rowBetween}>
        <Text style={[font.h3, { color: colors.text, marginBottom: spacing.sm }]}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Muted({ children, style, numberOfLines }: { children: React.ReactNode; style?: object; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[font.small, { color: colors.textMuted }, style]}>
      {children}
    </Text>
  );
}

export function Body({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[font.body, { color: colors.text, lineHeight: 22 }, style]}>{children}</Text>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, style]}>{children}</View>;
}

/* --------------------------------- controls ------------------------------- */

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
  small,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const bg =
    variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : variant === 'secondary' ? colors.surface : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? colors.white : variant === 'ghost' ? colors.primary : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && { paddingVertical: 8, paddingHorizontal: 12 },
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <Text style={[font.label, { color: fg, fontSize: small ? 13 : 15 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color = colors.text,
  bg = colors.surface,
  size = 20,
  label,
}: {
  icon: IconName;
  onPress?: () => void;
  color?: string;
  bg?: string;
  size?: number;
  label: string;
}) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={8} style={[styles.iconBtn, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

/** Emails, phone numbers and links are typed left to right, even in Arabic. */
const LTR_KEYBOARDS = new Set(['email-address', 'phone-pad', 'url']);
const NUMBER_KEYBOARDS = new Set(['number-pad', 'decimal-pad', 'numeric', 'phone-pad']);
export const ltrInput = { textAlign: 'left', writingDirection: 'ltr' } as const;

export { latinDigits } from '../lib/digits';
import { latinDigits } from '../lib/digits';

export function Field({
  label,
  hint,
  error,
  ...props
}: TextInputProps & { label?: string; hint?: string; error?: string }) {
  // Number and phone fields: Arabic digits are turned into 0-9 as they are typed (owner, 12 Dec 2026).
  const numeric = !!props.keyboardType && NUMBER_KEYBOARDS.has(props.keyboardType);
  const onChangeText = numeric && props.onChangeText ? (v: string) => props.onChangeText!(latinDigits(v)) : props.onChangeText;
  return (
    <View style={{ marginBottom: spacing.lg }}>
      {label ? <Text style={[font.label, { color: colors.text, marginBottom: 6 }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        {...props}
        onChangeText={onChangeText}
        style={[
          styles.input,
          props.multiline && { minHeight: 96, textAlignVertical: 'top' },
          props.keyboardType && LTR_KEYBOARDS.has(props.keyboardType) ? ltrInput : null,
          error ? { borderColor: colors.danger } : null,
          props.style,
        ]}
      />
      {error ? <Text style={[font.small, { color: colors.danger, marginTop: 4 }]}>{error}</Text> : null}
      {hint && !error ? <Muted style={{ marginTop: 4 }}>{hint}</Muted> : null}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  trailingIcon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** A small icon after the label, e.g. an arrow that says the chip opens more choices. */
  trailingIcon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        selected && { backgroundColor: colors.text, borderColor: colors.text },
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? colors.white : colors.text} /> : null}
      <Text style={[font.label, { color: selected ? colors.white : colors.text }]}>{tOpt(label)}</Text>
      {trailingIcon ? <Ionicons name={trailingIcon} size={14} color={selected ? colors.white : colors.text} /> : null}
    </Pressable>
  );
}

/** Horizontal chip row. Single or multi select. */
export function ChipSelect<T extends string>({
  options,
  value,
  onChange,
  multi,
  allowNone = true,
  labelOf,
}: {
  options: readonly T[];
  /** Custom label; by default the option is translated with tOpt. */
  labelOf?: (o: T) => string;
  value: T | T[] | null;
  onChange: (v: any) => void;
  multi?: boolean;
  allowNone?: boolean;
}) {
  const isSel = (o: T) => (Array.isArray(value) ? value.includes(o) : value === o);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}>
      {options.map((o) => (
        <Chip
          key={o}
          label={labelOf ? labelOf(o) : tOpt(o)}
          selected={isSel(o)}
          onPress={() => {
            if (multi) {
              const arr = (value as T[]) ?? [];
              onChange(arr.includes(o) ? arr.filter((x) => x !== o) : [...arr, o]);
            } else {
              onChange(isSel(o) && allowNone ? null : o);
            }
          }}
        />
      ))}
    </ScrollView>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={[styles.rowBetween, { paddingVertical: spacing.md }]}>
      <View style={{ flex: 1, paddingEnd: spacing.md }}>
        <Text style={[font.body, { color: colors.text }]}>{label}</Text>
        {hint ? <Muted>{hint}</Muted> : null}
      </View>
      <View style={[styles.switch, value && { backgroundColor: colors.primary }]}>
        <View style={[styles.knob, value && { alignSelf: 'flex-end' }]} />
      </View>
    </Pressable>
  );
}

/** Pick one value from a list in a bottom sheet. */
export function PickerSheet<T extends string>({
  visible,
  title,
  options,
  onPick,
  onClose,
  isGroup,
  allLabel,
  labelOf,
}: {
  visible: boolean;
  title: string;
  options: readonly T[];
  onPick: (v: T | null) => void;
  onClose: () => void;
  /** Text of the first "everything" row; "All of Lebanon" by default. */
  allLabel?: string;
  /** Custom label; by default the option is translated with tOpt. */
  labelOf?: (o: T) => string;
  /** Group headings (e.g. governorates) are bold; the items under them are indented. */
  isGroup?: (v: T) => boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <Text style={[font.h3, { marginBottom: spacing.md }]}>{title}</Text>
        <FlatList
          data={['All', ...options]}
          keyExtractor={(x) => x}
          renderItem={({ item }) => (
            <Pressable
              style={styles.sheetItem}
              onPress={() => {
                onPick(item === 'All' ? null : (item as T));
                onClose();
              }}
            >
              <Text
                style={[
                  isGroup && item !== 'All' && isGroup(item as T) ? font.label : font.body,
                  isGroup && item !== 'All' && !isGroup(item as T) ? { paddingStart: spacing.lg, color: colors.textMuted } : null,
                  isGroup && item !== 'All' && isGroup(item as T) ? { fontSize: 15 } : null,
                ]}
              >
                {item === 'All' ? (allLabel ?? t('c_ui.all_of_lebanon')) : labelOf ? labelOf(item as T) : tOpt(item)}
              </Text>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

/** A closed filter: "Region: Beirut ▾". Tapping it opens a PickerSheet (owner, 12 Dec 2026). */
export function FilterButton({ label, value, onPress }: { label: string; value?: string | null; onPress: () => void }) {
  const on = !!value;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 10,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? colors.text : colors.border,
        backgroundColor: on ? colors.text : colors.background,
      }}
    >
      <Text style={[font.label, { color: on ? colors.background : colors.text }]} numberOfLines={1}>
        {value ? `${label}: ${value}` : label}
      </Text>
      <Ionicons name="chevron-down" size={16} color={on ? colors.background : colors.text} />
    </Pressable>
  );
}

/* --------------------------------- display -------------------------------- */

/** Brand colours (src/theme.ts) dark enough for white initials. */
const AVATAR_COLORS = [colors.primary, colors.primaryDark, colors.accent, colors.goldText, colors.info];

/** Profile photo, or the person's initials on a colour picked from their name when there is none. */
export function Avatar({ uri, size = 48, name }: { uri?: string; size?: number; name?: string }) {
  if (uri) return <Photo uri={uri} thumb style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surface }} />;
  const initials = (name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const bg = initials ? AVATAR_COLORS[[...(name ?? '')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATAR_COLORS.length] : colors.surface;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {initials ? (
        <Text style={[font.h3, { color: colors.white, fontSize: size * 0.38 }]}>{initials}</Text>
      ) : (
        <Ionicons name="person" size={size / 2} color={colors.textMuted} />
      )}
    </View>
  );
}

/** Swipeable photos inside one card. */
export function Carousel({
  images,
  height,
  rounded = true,
  onIndexChange,
  watermark,
  viewer,
  onDelete,
}: {
  images: string[];
  height: number;
  /** Admins only: remove a photo from the full-screen view. */
  onDelete?: (index: number) => Promise<void>;
  /** Tapping a photo opens it full screen, to swipe through the photos. */
  viewer?: boolean;
  rounded?: boolean;
  onIndexChange?: (index: number) => void;
  /** A pro's photos: protected, with their watermark (if any). */
  watermark?: string | null;
}) {
  const { width: winW } = useWindowDimensions();
  const [w, setW] = useState(winW);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  if (!images.length) {
    return (
      <View style={{ height, borderRadius: rounded ? radius.lg : 0, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="image-outline" size={40} color={colors.textMuted} />
      </View>
    );
  }
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ borderRadius: rounded ? radius.lg : 0, overflow: 'hidden' }}>
      <FlatList
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(u, i) => u + i}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(Math.abs(e.nativeEvent.contentOffset.x) / w);
          setIndex(i);
          onIndexChange?.(i);
        }}
        renderItem={({ item, index: i }) => {
          const photo =
            watermark !== undefined ? (
              <ProtectedPhoto uri={item} watermark={watermark} style={{ width: w, height, backgroundColor: colors.surface }} />
            ) : (
              <Photo uri={item} style={{ width: w, height, backgroundColor: colors.surface }} />
            );
          return viewer ? (
            <Pressable onPress={() => setOpen(i)} accessibilityRole="imagebutton" accessibilityLabel={t('photo_viewer.open')}>
              {photo}
            </Pressable>
          ) : (
            photo
          );
        }}
      />
      {viewer && open !== null ? <PhotoViewer images={images} start={open} watermark={watermark} onDelete={onDelete} onClose={() => setOpen(null)} /> : null}
      {images.length > 1 ? (
        <View style={styles.dots}>
          {images.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && { backgroundColor: colors.white, width: 14 }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Shield shown next to the name of people whose ID SnapSpotter checked. */
export function VerifiedBadge({ withLabel, size = 16 }: { withLabel?: boolean; size?: number }) {
  return (
    <View accessibilityLabel={t('verified.label')} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Ionicons name="shield-checkmark" size={size} color={colors.info} />
      {withLabel ? <Text style={[font.small, { color: colors.info, fontWeight: '600' }]}>{t('verified.label')}</Text> : null}
    </View>
  );
}

/** "PRO": the page is on the free trial or a paid plan. */
export function ProBadge() {
  return (
    <View accessibilityLabel={t('pro_badge.label')} style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, backgroundColor: colors.gold }}>
      <Text style={[font.small, { color: colors.text, fontWeight: '800', fontSize: 11, letterSpacing: 0.5 }]}>{t('pro_badge.short')}</Text>
    </View>
  );
}

/** A name followed by the verified shield (when verified) and the Pro badge (when Pro). */
/** Owner (12 Dec 2026): pages on the Premium plan get a blue tick beside their name. */
export function PremiumTick({ size = 17 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel={t('premium_tick.label')}>
      <Ionicons name="checkmark-circle" size={size} color={PREMIUM_BLUE} />
    </View>
  );
}
const PREMIUM_BLUE = '#1D9BF0';

/** Owner (30 Dec 2026): pages open right away; until SnapSpotter checks the owner's ID they show "Not verified". */
export function NotVerifiedBadge() {
  return (
    <View accessibilityLabel={t('verified.not_verified')} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Ionicons name="shield-outline" size={15} color={colors.textMuted} />
      <Text style={[font.small, { color: colors.textMuted, fontWeight: '600' }]}>{t('verified.not_verified')}</Text>
    </View>
  );
}

export function NameLine({ name, verified, pro, premium, style, withLabel, notVerified }: { name: string; verified?: boolean; pro?: boolean; premium?: boolean; style: object; withLabel?: boolean; notVerified?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, flexWrap: 'wrap' }}>
      <Text style={[style, { flexShrink: 1 }]} numberOfLines={2}>
        {name}
      </Text>
      {premium ? <PremiumTick /> : null}
      {verified ? <VerifiedBadge withLabel={withLabel} /> : notVerified ? <NotVerifiedBadge /> : null}
      {pro ? <ProBadge /> : null}
    </View>
  );
}

export function Badge({ label, color = colors.primary }: { label: string; color?: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '1A' }]}>
      <Text style={[font.label, { color, fontSize: 12 }]}>{label}</Text>
    </View>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl * 1.5, gap: spacing.sm }}>
      <Ionicons name={icon} size={40} color={colors.textMuted} />
      <Text style={[font.h3, { color: colors.text }]}>{title}</Text>
      {text ? <Muted style={{ textAlign: 'center', maxWidth: 280 }}>{text}</Muted> : null}
      {action}
    </View>
  );
}

export function InfoRow({ icon, label, value }: { icon: IconName; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm }}>
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Muted>{label}</Muted>
        <Body>{value}</Body>
      </View>
    </View>
  );
}

export function ListItem({
  icon,
  title,
  subtitle,
  onPress,
  right,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listItem, pressed && { backgroundColor: colors.surface }]}>
      {icon ? <Ionicons name={icon} size={22} color={colors.text} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Muted>{subtitle}</Muted> : null}
      </View>
      {right ?? (onPress ? <Ionicons name={dirIcon('chevron-forward')} size={18} color={colors.textMuted} /> : null)}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.white,
    textAlign: isRTL ? 'right' : 'left',
    writingDirection: isRTL ? 'rtl' : 'ltr',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  switch: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.border, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white },
  sheetBackdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '60%',
  },
  sheetItem: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
});
