import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  averagePerWorkingDay,
  bestHour,
  filterRange,
  hourlyUntung,
  summarize,
} from '../../core/ledger';
import {
  formatDayLabel,
  formatLongDate,
  monthRangeOf,
  tzOffsetMinutesNow,
  weekRangeOf,
} from '../../core/period';
import { useLedger } from '../../state/store';
import { HourChart, Segmented } from '../../ui/parts';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Screen,
  SectionLabel,
} from '../../ui/primitives';
import { AverageCard, HourHighlight, PeriodSummary } from '../../ui/stats-ui';
import { space } from '../../ui/theme';

type RangeKey = 'week' | 'month';

export default function StatistikScreen() {
  const today = useLedger((state) => state.today);
  const transactions = useLedger((state) => state.transactions);
  const settings = useLedger((state) => state.settings);

  const [range, setRange] = useState<RangeKey>('week');
  // Snapshot once per visit: the device offset is fixed for the lifetime of this screen.
  const [tzOffsetMinutes] = useState(() => tzOffsetMinutesNow(Date.now()));

  const bounds = useMemo(
    () => (range === 'week' ? weekRangeOf(today) : monthRangeOf(today)),
    [range, today],
  );
  const period = useMemo(
    () => filterRange(transactions, bounds.from, bounds.to),
    [transactions, bounds],
  );
  const summary = useMemo(() => summarize(period), [period]);
  const buckets = useMemo(
    () => hourlyUntung(period, tzOffsetMinutes),
    [period, tzOffsetMinutes],
  );
  const best = useMemo(() => bestHour(buckets), [buckets]);
  const timedCount = useMemo(
    () => buckets.reduce((total, bucket) => total + bucket.count, 0),
    [buckets],
  );
  const average = useMemo(
    () => averagePerWorkingDay(transactions, bounds.from, bounds.to),
    [transactions, bounds],
  );

  const hasIncome = summary.income > 0;
  const periodLabel =
    range === 'week'
      ? `${formatDayLabel(bounds.from, today)} – ${formatDayLabel(bounds.to, today)}`
      : `${formatLongDate(bounds.from)} – ${formatLongDate(bounds.to)}`;
  const periodWord = range === 'week' ? 'minggu ini' : 'bulan ini';

  return (
    <Screen>
      <View style={styles.header}>
        <AppText variant="title">Statistik</AppText>
        <AppText variant="caption" tone="dim">
          {periodLabel}
        </AppText>
      </View>

      <Segmented
        options={[
          { value: 'week', label: 'Minggu' },
          { value: 'month', label: 'Bulan' },
        ]}
        value={range}
        onChange={setRange}
      />

      {hasIncome ? (
        <>
          <PeriodSummary label={periodWord.toUpperCase()} summary={summary} />

          <SectionLabel
            right={
              <AppText variant="caption" tone="dim">
                {timedCount} transaksi berjam
              </AppText>
            }
          >
            JAM EMAS
          </SectionLabel>
          <Card>
            {best ? <HourHighlight best={best} /> : null}
            {best ? <HourChart buckets={buckets} best={best} /> : null}
            <AppText variant="caption" tone="dim">
              Batang tertinggi berwarna kuning: jam paling menghasilkan. Tinggi batang dibandingkan
              dengan jam terbaik di periode ini.
            </AppText>
            <AppText variant="caption" tone="dim">
              Grafik hanya memakai transaksi yang punya jam, yaitu hasil screenshot riwayat ojol.
              Struk hanya menyimpan tanggal, jadi otomatis masuk pukul 12:00.
            </AppText>
          </Card>

          <SectionLabel>PER HARI KERJA</SectionLabel>
          <AverageCard
            average={average.average}
            workingDays={average.workingDays}
            target={settings.targetHarian}
          />
          <AppText variant="caption" tone="dim" style={styles.footnote}>
            Minggu mulai hari Senin, bulan mengikuti kalender HP. Hari tanpa pemasukan tidak
            menurunkan rata-rata karena tidak dihitung sebagai hari kerja.
          </AppText>
        </>
      ) : (
        <>
          <EmptyState
            icon="📊"
            title={`Belum ada pemasukan ${periodWord}`}
            body={
              summary.count > 0
                ? `Ada ${summary.count} transaksi pengeluaran tercatat, tapi untung dan jam emas baru bisa dihitung setelah ada pemasukan. Catat order lewat tombol +, atau tarik screenshot riwayat ojol supaya grafiknya terisi.`
                : 'Statistik dihitung dari transaksi yang kamu catat. Mulai dari order pertama lewat tombol +, atau tarik screenshot riwayat Gojek/Grab supaya jam emas langsung terisi.'
            }
          />
          <View style={styles.emptyActions}>
            <Button label="Catat transaksi" onPress={() => router.push('/entri')} />
            <Button
              label="Scan riwayat ojol"
              variant="secondary"
              onPress={() => router.push('/scan')}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  emptyActions: { gap: space.sm },
  footnote: { marginTop: -space.sm },
});
