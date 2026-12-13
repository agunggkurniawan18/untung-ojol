import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { dailySeries, filterRange, summarize } from '../../core/ledger';
import { formatLongDate } from '../../core/period';
import { summarizeShift } from '../../core/shift';
import { useLedger } from '../../state/store';
import {
  DayStrip,
  HeroCard,
  ShiftCard,
  TransactionRow,
  WalletPills,
} from '../../ui/parts';
import { AppText, Button, Card, EmptyState, ErrorNote, Screen, SectionLabel } from '../../ui/primitives';
import { colors, space } from '../../ui/theme';

export default function BerandaScreen() {
  const today = useLedger((state) => state.today);
  const transactions = useLedger((state) => state.transactions);
  const wallets = useLedger((state) => state.wallets);
  const categories = useLedger((state) => state.categories);
  const settings = useLedger((state) => state.settings);
  const openShift = useLedger((state) => state.openShift);
  const shifts = useLedger((state) => state.shifts);
  const error = useLedger((state) => state.error);

  const todayTransactions = useMemo(
    () => filterRange(transactions, today, today),
    [transactions, today],
  );
  const summary = useMemo(() => summarize(todayTransactions), [todayTransactions]);
  const series = useMemo(() => dailySeries(transactions, today, 7), [transactions, today]);
  const lastShift = useMemo(() => {
    if (!openShift) return null;
    return summarizeShift(openShift, transactions, Date.now());
  }, [openShift, transactions]);

  const hasHistory = transactions.length > 0;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="micro" tone="dim">
            UNTUNG OJOL
          </AppText>
          <AppText variant="title">{formatLongDate(today)}</AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pengaturan"
          onPress={() => router.push('/pengaturan')}
          style={styles.headerButton}
        >
          <Ionicons name="settings-outline" size={22} color={colors.textMuted} />
        </Pressable>
      </View>

      {error ? <ErrorNote message={error} /> : null}

      <HeroCard
        untung={summary.untung}
        income={summary.income}
        expense={summary.expense}
        target={settings.targetHarian}
      />

      <WalletPills wallets={wallets} />

      <ShiftCard />

      <SectionLabel right={<AppText variant="caption" tone="dim">7 hari</AppText>}>
        UNTUNG MINGGU INI
      </SectionLabel>
      <Card style={styles.stripCard}>
        <DayStrip series={series} today={today} />
      </Card>

      <SectionLabel right={<AppText variant="caption" tone="dim">{summary.count} transaksi</AppText>}>
        HARI INI
      </SectionLabel>

      {todayTransactions.length === 0 ? (
        <EmptyState
          icon="🗒️"
          title="Belum ada catatan hari ini"
          body="Tambah pemasukan atau pengeluaran lewat tombol +, atau tarik screenshot riwayat ojol lalu simpan sekaligus."
          action={
            <Button
              label="Scan riwayat ojol"
              variant="secondary"
              onPress={() => router.push('/scan')}
            />
          }
        />
      ) : (
        <Card style={styles.listCard}>
          {todayTransactions.map((transaction, index) => (
            <View key={transaction.id}>
              {index > 0 ? <View style={styles.rowDivider} /> : null}
              <TransactionRow
                transaction={transaction}
                categories={categories}
                today={today}
              />
            </View>
          ))}
        </Card>
      )}

      {todayTransactions.length > 0 ? (
        <Button label="Scan riwayat ojol" variant="ghost" onPress={() => router.push('/scan')} />
      ) : null}

      {!hasHistory ? (
        <AppText variant="caption" tone="dim" style={styles.hint}>
          Tip: mulai shift sebelum narik. Nanti aplikasi menghitung Rp/jam dan jam paling
          menghasilkan.
        </AppText>
      ) : null}

      {lastShift && lastShift.perHour !== null ? (
        <AppText variant="caption" tone="dim" style={styles.hint}>
          Shift berjalan: {lastShift.count} transaksi tercatat.
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stripCard: { paddingVertical: space.lg },
  listCard: { paddingVertical: space.xs, gap: 0 },
  rowDivider: { height: 1, backgroundColor: colors.border, opacity: 0.6 },
  hint: { marginTop: space.sm },
});
