import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Transaction } from '../../core/types';
import { useLedger } from '../../state/store';
import {
  HISTORY_FILTERS,
  filterHistory,
  groupHistory,
  historyTotals,
  untungByDay,
  type HistoryDay,
  type HistoryFilterValue,
} from '../../ui/history-filter';
import { DayGroupHeader, TransactionRow } from '../../ui/parts';
import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorNote,
  Money,
} from '../../ui/primitives';
import { colors, radius, space } from '../../ui/theme';

/**
 * A SectionList section. `data` is the name SectionList requires; `dayUntung` is the
 * untung of the whole day (all transactions), so a filtered day header still tells the
 * truth about that day instead of pretending the visible rows are the day.
 */
interface HistorySection {
  date: string;
  data: Transaction[];
  dayUntung: number;
}

function RowSeparator() {
  return <View style={styles.rowSeparator} />;
}

export default function RiwayatScreen() {
  const status = useLedger((state) => state.status);
  const today = useLedger((state) => state.today);
  const transactions = useLedger((state) => state.transactions);
  const categories = useLedger((state) => state.categories);
  const error = useLedger((state) => state.error);

  const [filter, setFilter] = useState<HistoryFilterValue>('all');
  const [query, setQuery] = useState('');

  // Sorting and grouping happen once per transaction list, not per keystroke.
  const allDays = useMemo<HistoryDay[]>(() => groupHistory(transactions), [transactions]);
  const totalUntungByDay = useMemo(() => untungByDay(allDays), [allDays]);

  // One pass per filter/search change feeds both the sections and the header totals.
  const visibleDays = useMemo(
    () => filterHistory(allDays, filter, query),
    [allDays, filter, query],
  );

  const sections = useMemo<HistorySection[]>(
    () =>
      visibleDays.map((day) => ({
        date: day.date,
        data: day.items,
        dayUntung: totalUntungByDay[day.date] ?? day.untung,
      })),
    [visibleDays, totalUntungByDay],
  );

  const totals = useMemo(() => historyTotals(visibleDays), [visibleDays]);

  const renderItem = useCallback(
    ({ item }: { item: Transaction }) => (
      <TransactionRow transaction={item} categories={categories} today={today} />
    ),
    [categories, today],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: HistorySection }) => (
      <DayGroupHeader date={section.date} today={today} untung={section.dayUntung} />
    ),
    [today],
  );

  const resetFilters = () => {
    setFilter('all');
    setQuery('');
  };

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.titleBlock}>
        <AppText variant="micro" tone="dim">
          RIWAYAT
        </AppText>
        <AppText variant="title">Semua transaksi</AppText>
      </View>

      {error ? <ErrorNote message={error} /> : null}

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textDim} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Cari catatan…"
          placeholderTextColor={colors.textDim}
          style={styles.searchInput}
          accessibilityLabel="Cari transaksi berdasarkan catatan"
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={80}
          selectionColor={colors.accent}
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
            onPress={() => setQuery('')}
            hitSlop={10}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={18} color={colors.textDim} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}
      >
        {HISTORY_FILTERS.map((entry) => (
          <Chip
            key={entry.value}
            label={entry.label}
            selected={filter === entry.value}
            tone={
              entry.value === 'income'
                ? 'income'
                : entry.value === 'expense'
                  ? 'expense'
                  : 'default'
            }
            onPress={() => setFilter(entry.value)}
          />
        ))}
      </ScrollView>

      <Card style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <AppText variant="micro" tone="dim">
            {totals.count} TRANSAKSI
          </AppText>
          <AppText variant="caption" tone="dim">
            {totals.days} hari
          </AppText>
        </View>
        <View style={styles.summaryRow}>
          <AppText variant="caption" tone="muted">
            Untung dari hasil ini
          </AppText>
          <Money value={totals.untung} variant="numberLarge" signed />
        </View>
        <View style={styles.summarySplit}>
          <View style={styles.flex}>
            <AppText variant="caption" tone="muted">
              Masuk
            </AppText>
            <Money value={totals.income} variant="number" tone="income" />
          </View>
          <View style={styles.flex}>
            <AppText variant="caption" tone="muted">
              Keluar
            </AppText>
            <Money value={totals.expense} variant="number" tone="expense" />
          </View>
        </View>
      </Card>
    </View>
  );

  const listEmpty =
    status === 'loading' ? (
      <AppText variant="body" tone="muted" style={styles.loading}>
        Memuat transaksi…
      </AppText>
    ) : transactions.length === 0 ? (
      <EmptyState
        icon="🗒️"
        title="Belum ada transaksi"
        body="Semua yang kamu catat akan muncul di sini, dikelompokkan per hari dengan untung hariannya."
        action={
          <Button label="Catat transaksi" onPress={() => router.push('/entri')} />
        }
      />
    ) : (
      <EmptyState
        icon="🔍"
        title="Tidak ada yang cocok"
        body="Tidak ada transaksi dengan jenis dan kata kunci itu. Coba kata lain, atau kembali ke semua transaksi."
        action={<Button label="Reset filter" variant="secondary" onPress={resetFilters} />}
      />
    );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <SectionList<Transaction, HistorySection>
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        ItemSeparatorComponent={RowSeparator}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        updateCellsBatchingPeriod={50}
        windowSize={11}
        contentContainerStyle={styles.content}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: 120,
    flexGrow: 1,
  },
  flex: { flex: 1 },
  headerBlock: { gap: space.md, paddingBottom: space.xs },
  titleBlock: { gap: space.xs },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 0,
    color: colors.text,
    fontSize: 16,
    fontWeight: '500',
  },
  clearButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', gap: space.sm, paddingRight: space.lg },
  summaryCard: { gap: space.sm },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  summarySplit: { flexDirection: 'row', gap: space.lg },
  rowSeparator: { height: 1, backgroundColor: colors.border, opacity: 0.6 },
  loading: { paddingVertical: space.xxl },
});
