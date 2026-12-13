import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { addDays, formatDayLabel, formatDuration, formatLongDate, localDateOf, tzOffsetMinutesNow } from '../core/period';
import { summarizeShift } from '../core/shift';
import { formatRupiah } from '../core/money';
import type { Category, DaySummary, HourBucket, Shift, Transaction, Wallet } from '../core/types';
import { useLedger } from '../state/store';
import { amountTone, categoryIcon, transactionSubtitle, transactionTitle } from './present';
import { AppText, Card, Money, ProgressBar } from './primitives';
import { colors, radius, space, type as typeScale } from './theme';

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <AppText variant="label" tone={active ? 'default' : 'muted'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function DayStrip({ series, today }: { series: DaySummary[]; today: string }) {
  const best = Math.max(...series.map((day) => Math.max(day.untung, 0)), 1);
  return (
    <View style={styles.strip}>
      {series.map((day) => {
        const isToday = day.date === today;
        const height = day.untung > 0 ? Math.max(6, Math.round((day.untung / best) * 56)) : 3;
        return (
          <View key={day.date} style={styles.stripItem}>
            <View
              style={[
                styles.stripBar,
                {
                  height,
                  backgroundColor: day.untung > 0 ? (isToday ? colors.accent : colors.borderStrong) : colors.border,
                },
              ]}
            />
            <AppText variant="micro" tone={isToday ? 'default' : 'dim'}>
              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][
                new Date(`${day.date}T00:00:00Z`).getUTCDay()
              ]}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

export function WalletPills({ wallets }: { wallets: Wallet[] }) {
  const balances = useLedger((state) => state.balances);
  return (
    <View style={styles.walletRow}>
      {wallets.map((wallet) => {
        const value = balances[wallet.id] ?? 0;
        return (
          <View key={wallet.id} style={styles.walletPill}>
            <AppText variant="caption" tone="muted">
              {wallet.name}
            </AppText>
            <AppText style={[typeScale.number, { color: value < 0 ? colors.expense : colors.text }]}>
              {formatRupiah(value)}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

export function ShiftCard() {
  const openShift = useLedger((state) => state.openShift);
  const shifts = useLedger((state) => state.shifts);
  const transactions = useLedger((state) => state.transactions);
  const today = useLedger((state) => state.today);
  const startShift = useLedger((state) => state.startShift);
  const stopShift = useLedger((state) => state.stopShift);
  const busy = useLedger((state) => state.busy);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!openShift) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [openShift]);

  const closedToday = shifts.find(
    (shift) =>
      shift.endedAt !== null &&
      localDateOf(shift.startedAt, tzOffsetMinutesNow(Date.now())) === today,
  );

  const shift: Shift | null = openShift ?? closedToday ?? null;

  if (!shift) {
    return (
      <Card style={styles.shiftCard}>
        <View style={styles.rowBetween}>
          <View style={styles.flex}>
            <AppText variant="micro" tone="dim">
              SHIFT
            </AppText>
            <AppText variant="body" tone="muted">
              Belum mulai kerja hari ini
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mulai shift"
            onPress={() => void startShift().catch(() => undefined)}
            disabled={busy}
            style={styles.smallPrimary}
          >
            <Ionicons name="play" size={16} color={colors.accentInk} />
            <AppText variant="label" tone="inverse">
              Mulai shift
            </AppText>
          </Pressable>
        </View>
      </Card>
    );
  }

  const summary = summarizeShift(shift, transactions, openShift ? now : (shift.endedAt ?? now));

  return (
    <Card style={styles.shiftCard}>
      <View style={styles.rowBetween}>
        <AppText variant="micro" tone={openShift ? 'accent' : 'dim'}>
          {openShift ? 'SHIFT BERJALAN' : 'SHIFT TERAKHIR'}
        </AppText>
        {openShift ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop shift"
            onPress={() => void stopShift().catch(() => undefined)}
            disabled={busy}
            style={styles.smallGhost}
          >
            <Ionicons name="stop" size={14} color={colors.expense} />
            <AppText variant="label" tone="expense">
              Stop
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.rowBetween}>
        <View>
          <AppText variant="caption" tone="muted">
            Durasi
          </AppText>
          <AppText variant="numberLarge">{formatDuration(summary.durationMs)}</AppText>
        </View>
        <View style={styles.alignEnd}>
          <AppText variant="caption" tone="muted">
            Rp/jam
          </AppText>
          <AppText variant="numberLarge" tone={summary.perHour === null ? 'dim' : 'default'}>
            {summary.perHour === null ? '—' : formatRupiah(summary.perHour)}
          </AppText>
        </View>
        <View style={styles.alignEnd}>
          <AppText variant="caption" tone="muted">
            Untung
          </AppText>
          <AppText variant="numberLarge" tone={summary.untung >= 0 ? 'income' : 'expense'}>
            {formatRupiah(summary.untung)}
          </AppText>
        </View>
      </View>

      {summary.perHour === null ? (
        <AppText variant="caption" tone="dim">
          Rp/jam muncul setelah 10 menit kerja.
        </AppText>
      ) : null}
    </Card>
  );
}

export function HeroCard({
  untung,
  income,
  expense,
  target,
}: {
  untung: number;
  income: number;
  expense: number;
  target: number;
}) {
  const ratio = target > 0 ? untung / target : 0;
  const remaining = target - untung;
  const reached = remaining <= 0;

  return (
    <Card style={styles.hero}>
      <AppText variant="micro" tone="dim">
        UNTUNG HARI INI
      </AppText>
      <Money value={untung} variant="display" signed />
      <View style={styles.heroProgress}>
        <ProgressBar ratio={ratio} tone={reached ? 'income' : 'accent'} />
        <View style={styles.rowBetween}>
          <AppText variant="caption" tone="muted">
            {reached
              ? `Lebih ${formatRupiah(Math.abs(remaining))} dari target`
              : `Kurang ${formatRupiah(Math.max(remaining, 0))} lagi`}
          </AppText>
          <AppText variant="caption" tone="dim">
            Target {formatRupiah(target)}
          </AppText>
        </View>
      </View>
      <View style={styles.heroFooter}>
        <View style={styles.flex}>
          <AppText variant="caption" tone="muted">
            Masuk
          </AppText>
          <AppText style={[typeScale.number, { color: colors.income }]}>{formatRupiah(income)}</AppText>
        </View>
        <View style={styles.heroDivider} />
        <View style={styles.flex}>
          <AppText variant="caption" tone="muted">
            Keluar
          </AppText>
          <AppText style={[typeScale.number, { color: colors.expense }]}>
            {formatRupiah(expense)}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

export function TransactionRow({
  transaction,
  categories,
  today,
  showDate = false,
}: {
  transaction: Transaction;
  categories: Category[];
  today: string;
  showDate?: boolean;
}) {
  const sign = transaction.kind === 'income' ? '+' : transaction.kind === 'expense' ? '−' : '→';
  const tone = amountTone(transaction.kind);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${transactionTitle(transaction, categories)}, ${formatRupiah(transaction.amount)}`}
      onPress={() => router.push(`/transaksi/${transaction.id}`)}
      style={({ pressed }) => [styles.txRow, pressed && styles.pressed]}
    >
      <View style={styles.txIcon}>
        <AppText variant="body">{categoryIcon(categories, transaction.categoryId)}</AppText>
      </View>
      <View style={styles.flex}>
        <AppText variant="body" numberOfLines={1}>
          {transactionTitle(transaction, categories)}
        </AppText>
        <AppText variant="caption" tone="dim" numberOfLines={1}>
          {showDate ? `${formatDayLabel(transaction.localDate, today)} · ` : ''}
          {transactionSubtitle(transaction, categories)}
        </AppText>
      </View>
      <AppText style={[typeScale.number, { color: tone }]}>
        {`${sign}${formatRupiah(transaction.amount)}`}
      </AppText>
    </Pressable>
  );
}

export function HourChart({ buckets, best }: { buckets: HourBucket[]; best: HourBucket | null }) {
  const peak = Math.max(...buckets.map((bucket) => Math.max(bucket.untung, 0)), 1);
  return (
    <View>
      <View style={styles.chart}>
        {buckets.map((bucket) => {
          const height = bucket.untung > 0 ? Math.max(4, Math.round((bucket.untung / peak) * 96)) : 2;
          const isBest = best?.hour === bucket.hour;
          return (
            <View key={bucket.hour} style={styles.chartColumn}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height,
                    backgroundColor:
                      bucket.untung > 0 ? (isBest ? colors.accent : colors.borderStrong) : colors.border,
                  },
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.chartLabels}>
        {[0, 6, 12, 18, 23].map((hour) => (
          <AppText key={hour} variant="micro" tone="dim">
            {String(hour).padStart(2, '0')}
          </AppText>
        ))}
      </View>
    </View>
  );
}

export function DateStepper({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (date: string) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hari sebelumnya"
        onPress={() => onChange(addDays(date, -1))}
        style={styles.stepButton}
      >
        <Ionicons name="chevron-back" size={18} color={colors.text} />
      </Pressable>
      <AppText variant="label">{formatDayLabel(date, today)}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hari berikutnya"
        onPress={() => onChange(addDays(date, 1))}
        disabled={date >= today}
        style={[styles.stepButton, date >= today && { opacity: 0.3 }]}
      >
        <Ionicons name="chevron-forward" size={18} color={colors.text} />
      </Pressable>
    </View>
  );
}

export function SettingsRow({
  label,
  value,
  onPress,
  danger,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.settingsRow, pressed && styles.pressed]}
    >
      <AppText variant="body" tone={danger ? 'expense' : 'default'}>
        {label}
      </AppText>
      <View style={styles.settingsValue}>
        {value ? (
          <AppText variant="body" tone="muted">
            {value}
          </AppText>
        ) : null}
        {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.textDim} /> : null}
      </View>
    </Pressable>
  );
}

export function NoteInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="Catatan (opsional)"
      placeholderTextColor={colors.textDim}
      style={styles.noteInput}
      maxLength={80}
      accessibilityLabel="Catatan transaksi"
    />
  );
}

export function DayGroupHeader({
  date,
  today,
  untung,
}: {
  date: string;
  today: string;
  untung: number;
}) {
  return (
    <View style={styles.groupHeader}>
      <AppText variant="label" tone="muted">
        {formatDayLabel(date, today)}
      </AppText>
      <AppText variant="label" tone={untung >= 0 ? 'income' : 'expense'}>
        {formatRupiah(untung)}
      </AppText>
    </View>
  );
}

export function LongDate({ date }: { date: string }) {
  return (
    <AppText variant="caption" tone="dim">
      {formatLongDate(date)}
    </AppText>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flex: { flex: 1 },
  alignEnd: { alignItems: 'flex-end' },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  segmentActive: { backgroundColor: colors.surfaceAlt },
  strip: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.sm },
  stripItem: { flex: 1, alignItems: 'center', gap: space.xs },
  stripBar: { width: '70%', borderRadius: radius.sm, minHeight: 3 },
  walletRow: { flexDirection: 'row', gap: space.md },
  walletPill: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    gap: 2,
  },
  shiftCard: { gap: space.md },
  hero: { gap: space.md, paddingVertical: space.xl },
  heroProgress: { gap: space.sm },
  heroFooter: { flexDirection: 'row', gap: space.lg, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
  heroDivider: { width: 1, backgroundColor: colors.border },
  smallPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    minHeight: 44,
  },
  smallGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    minHeight: 36,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    minHeight: 56,
  },
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 100,
    gap: 2,
    paddingTop: space.sm,
  },
  chartColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { width: '100%', borderRadius: 3, minHeight: 2 },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    minHeight: 48,
  },
  stepButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    gap: space.md,
  },
  settingsValue: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  noteInput: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 16,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
});
