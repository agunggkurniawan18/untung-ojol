import { Platform, type TextStyle } from 'react-native';

export const colors = {
  bg: '#0A0E0D',
  bgElevated: '#0F1513',
  surface: '#141C19',
  surfaceAlt: '#1B2622',
  border: '#27342F',
  borderStrong: '#3A4A44',
  text: '#EFF5F2',
  textMuted: '#93A69E',
  textDim: '#63746C',
  accent: '#FFC94A',
  accentInk: '#1A1403',
  income: '#42D98C',
  expense: '#FF6A5C',
  transfer: '#7FB6FF',
  danger: '#FF6A5C',
  overlay: 'rgba(4, 7, 6, 0.72)',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 44,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

const tabular: TextStyle = Platform.select({
  android: { fontVariant: ['tabular-nums'] },
  default: { fontVariant: ['tabular-nums'] },
}) as TextStyle;

export const type = {
  display: { fontSize: 50, lineHeight: 56, fontWeight: '800', letterSpacing: -1.5, ...tabular },
  hero: { fontSize: 38, lineHeight: 44, fontWeight: '800', letterSpacing: -1, ...tabular },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 19, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 0.2 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8 },
  number: { fontSize: 17, lineHeight: 22, fontWeight: '700', ...tabular },
  numberLarge: { fontSize: 22, lineHeight: 28, fontWeight: '800', ...tabular },
} as const;

export const hit = { minWidth: 44, minHeight: 44 } as const;
