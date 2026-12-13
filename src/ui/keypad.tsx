import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatRupiah } from '../core/money';
import { colors, radius, space, type as typeScale } from './theme';

export function AmountDisplay({
  digits,
  tone = 'default',
  caption,
}: {
  digits: string;
  tone?: 'default' | 'income' | 'expense' | 'transfer';
  caption?: string;
}) {
  const value = digits ? Number(digits) : 0;
  const color =
    tone === 'income'
      ? colors.income
      : tone === 'expense'
        ? colors.expense
        : tone === 'transfer'
          ? colors.transfer
          : colors.text;

  return (
    <View style={styles.displayWrap}>
      <Text style={[typeScale.micro, styles.displayLabel]}>{caption ?? 'Nominal'}</Text>
      <View style={styles.displayRow}>
        <Text style={[typeScale.display, { color, fontSize: digits.length > 8 ? 38 : 50 }]}>
          {value === 0 ? 'Rp 0' : formatRupiah(value)}
        </Text>
      </View>
    </View>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'] as const;

export function Keypad({
  onDigit,
  onBackspace,
  onClear,
}: {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}) {
  return (
    <View style={styles.keypad}>
      {KEYS.map((key) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={key === '⌫' ? 'Hapus angka' : key}
          onPress={() => {
            void Haptics.selectionAsync();
            if (key === '⌫') onBackspace();
            else onDigit(key);
          }}
          onLongPress={key === '⌫' ? onClear : undefined}
          style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
        >
          <Text style={typeScale.numberLarge}>{key}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function appendDigit(current: string, digit: string): string {
  if (current === '0') current = '';
  const next = `${current}${digit}`;
  const trimmed = next.replace(/^0+/, '');
  return trimmed.slice(0, 12);
}

export function removeDigit(current: string): string {
  return current.slice(0, -1);
}

const styles = StyleSheet.create({
  displayWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.xxl,
    gap: space.sm,
  },
  displayRow: { flexDirection: 'row', alignItems: 'baseline' },
  displayLabel: { color: colors.textDim },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  key: {
    width: '31.5%',
    minHeight: 62,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
});
