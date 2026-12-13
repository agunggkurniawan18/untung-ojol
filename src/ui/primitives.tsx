import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatRupiah } from '../core/money';
import { colors, hit, radius, space, type as typeScale } from './theme';

type TextVariant = keyof typeof typeScale;
type Tone = 'default' | 'muted' | 'dim' | 'income' | 'expense' | 'accent' | 'transfer' | 'inverse';

const TONES: Record<Tone, string> = {
  default: colors.text,
  muted: colors.textMuted,
  dim: colors.textDim,
  income: colors.income,
  expense: colors.expense,
  accent: colors.accent,
  transfer: colors.transfer,
  inverse: colors.accentInk,
};

export function AppText({
  variant = 'body',
  tone = 'default',
  style,
  children,
  ...rest
}: TextProps & { variant?: TextVariant; tone?: Tone }) {
  return (
    <Text
      {...rest}
      style={[typeScale[variant] as object, { color: TONES[tone] }, style]}
      allowFontScaling
      maxFontSizeMultiplier={1.4}
    >
      {children}
    </Text>
  );
}

export function Money({
  value,
  variant = 'number',
  tone,
  signed = false,
  style,
}: {
  value: number;
  variant?: TextVariant;
  tone?: Tone;
  signed?: boolean;
  style?: StyleProp<TextProps['style']>;
}) {
  const resolvedTone: Tone =
    tone ?? (value > 0 && signed ? 'income' : value < 0 && signed ? 'expense' : 'default');
  const prefix = signed && value > 0 ? '+' : '';
  return (
    <Text
      style={[typeScale[variant] as object, { color: TONES[resolvedTone] }, style]}
      allowFontScaling
      maxFontSizeMultiplier={1.3}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {`${prefix}${formatRupiah(value)}`}
    </Text>
  );
}

export function Screen({
  children,
  scroll = true,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const content = <View style={[styles.content, style]}>{children}</View>;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'alt' | 'accent';
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'alt' && { backgroundColor: colors.surfaceAlt },
        tone === 'accent' && { backgroundColor: colors.surfaceAlt, borderColor: colors.accent },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionLabel}>
      <AppText variant="micro" tone="dim">
        {children}
      </AppText>
      {right}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const background =
    variant === 'primary'
      ? colors.accent
      : variant === 'danger'
        ? 'transparent'
        : variant === 'secondary'
          ? colors.surfaceAlt
          : 'transparent';
  const color =
    variant === 'primary'
      ? colors.accentInk
      : variant === 'danger'
        ? colors.danger
        : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) || Boolean(loading) }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: variant === 'primary' ? background : colors.border,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon}
          <Text style={[typeScale.heading, { color }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  label,
  onPress,
  children,
  style,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        { opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  tone = 'default',
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'default' | 'income' | 'expense';
  icon?: string;
}) {
  const selectedColor =
    tone === 'income' ? colors.income : tone === 'expense' ? colors.expense : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: selected ? selectedColor : colors.border,
          backgroundColor: selected ? colors.surfaceAlt : 'transparent',
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {icon ? <AppText variant="label">{icon} </AppText> : null}
      <AppText variant="label" tone={selected ? 'default' : 'muted'}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function ProgressBar({ ratio, tone = 'accent' }: { ratio: number; tone?: 'accent' | 'income' }) {
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${clamped * 100}%`,
            backgroundColor: tone === 'income' ? colors.income : colors.accent,
          },
        ]}
      />
    </View>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon = '—',
}: {
  title: string;
  body: string;
  action?: ReactNode;
  icon?: string;
}) {
  return (
    <View style={styles.empty}>
      <AppText variant="title" tone="dim">
        {icon}
      </AppText>
      <AppText variant="heading" style={styles.emptyTitle}>
        {title}
      </AppText>
      <AppText variant="body" tone="muted" style={styles.emptyBody}>
        {body}
      </AppText>
      {action}
    </View>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <View style={styles.errorNote}>
      <AppText variant="caption" tone="expense">
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingBottom: 140 },
  content: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.md,
  },
  sectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -space.sm,
  },
  divider: { height: 1, backgroundColor: colors.border },
  button: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: hit.minWidth,
    minHeight: hit.minHeight,
    borderRadius: radius.pill,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill },
  empty: {
    alignItems: 'flex-start',
    gap: space.sm,
    paddingVertical: space.xl,
  },
  emptyTitle: { marginTop: space.xs },
  emptyBody: { maxWidth: 320 },
  errorNote: {
    borderWidth: 1,
    borderColor: colors.expense,
    backgroundColor: 'rgba(255, 106, 92, 0.08)',
    borderRadius: radius.sm,
    padding: space.md,
  },
});
