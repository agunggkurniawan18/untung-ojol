import { StyleSheet, View } from 'react-native';

import { formatRupiah } from '../core/money';
import type { HourBucket, Summary } from '../core/types';
import { AppText, Card, Money, ProgressBar } from './primitives';
import { colors, space } from './theme';

/** "17:00–18:00" — the hour bucket an untung figure belongs to, wrapping at midnight. */
export function hourRangeLabel(hour: number): string {
  const start = String(hour % 24).padStart(2, '0');
  const end = String((hour + 1) % 24).padStart(2, '0');
  return `${start}:00–${end}:00`;
}

export function PeriodSummary({ label, summary }: { label: string; summary: Summary }) {
  return (
    <Card style={styles.hero}>
      <AppText variant="micro" tone="dim">
        {label}
      </AppText>
      <Money value={summary.untung} variant="display" signed />
      <AppText variant="caption" tone="muted">
        Untung = pemasukan − pengeluaran. Cairkan tidak dihitung.
      </AppText>

      <View style={styles.rule} />

      <View style={styles.twoUp}>
        <View style={styles.cell}>
          <AppText variant="caption" tone="muted">
            Pemasukan
          </AppText>
          <Money value={summary.income} variant="number" tone="income" />
        </View>
        <View style={styles.cell}>
          <AppText variant="caption" tone="muted">
            Pengeluaran
          </AppText>
          <Money value={summary.expense} variant="number" tone="expense" />
        </View>
      </View>

      <View style={styles.countRow}>
        <AppText variant="caption" tone="muted">
          Jumlah transaksi
        </AppText>
        <AppText variant="number">{String(summary.count)}</AppText>
      </View>
    </Card>
  );
}

/** The jam emas callout: the best hour said in words, with the untung it produced. */
export function HourHighlight({ best }: { best: HourBucket }) {
  return (
    <View style={styles.highlight}>
      <View style={styles.highlightText}>
        <AppText variant="caption" tone="muted">
          Jam paling menghasilkan
        </AppText>
        <AppText variant="title">{hourRangeLabel(best.hour)}</AppText>
      </View>
      <View style={styles.highlightValue}>
        <AppText variant="caption" tone="muted">
          Untung
        </AppText>
        <Money value={best.untung} variant="numberLarge" signed />
      </View>
    </View>
  );
}

export function AverageCard({
  average,
  workingDays,
  target,
}: {
  average: number;
  workingDays: number;
  target: number;
}) {
  const ratio = target > 0 ? average / target : 0;
  const reached = target > 0 && average >= target;

  return (
    <Card>
      <AppText variant="micro" tone="dim">
        RATA-RATA PER HARI KERJA
      </AppText>
      <Money value={average} variant="hero" signed />
      <AppText variant="caption" tone="muted">
        Dibagi {workingDays} hari kerja — hari yang punya pemasukan, bukan semua hari kalender.
      </AppText>

      {target > 0 ? (
        <>
          <ProgressBar ratio={ratio} tone={reached ? 'income' : 'accent'} />
          <AppText variant="caption" tone={reached ? 'income' : 'dim'}>
            {reached
              ? `Di atas target harian ${formatRupiah(target)}`
              : `${formatRupiah(Math.max(target - average, 0))} di bawah target harian ${formatRupiah(target)}`}
          </AppText>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.md, paddingVertical: space.xl },
  rule: { height: 1, backgroundColor: colors.border },
  twoUp: { flexDirection: 'row', gap: space.lg },
  cell: { flex: 1, gap: 2 },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space.md,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space.md,
  },
  highlightText: { flex: 1, gap: 2 },
  highlightValue: { alignItems: 'flex-end', gap: 2 },
});
