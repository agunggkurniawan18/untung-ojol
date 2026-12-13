import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { epochFromLocal } from '../core/scan/normalize';
import { tzOffsetMinutesNow } from '../core/period';
import type { Category, Transaction, TxKind } from '../core/types';
import { useLedger } from '../state/store';
import { AmountDisplay, Keypad, appendDigit, removeDigit } from './keypad';
import { DateStepper, NoteInput, Segmented } from './parts';
import { AppText, Button, Card, Chip, ErrorNote, IconButton, SectionLabel } from './primitives';
import { colors, space } from './theme';

const KIND_OPTIONS: { value: TxKind; label: string }[] = [
  { value: 'income', label: 'Pemasukan' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'transfer', label: 'Cairkan' },
];

const TONE: Record<TxKind, 'income' | 'expense' | 'transfer'> = {
  income: 'income',
  expense: 'expense',
  transfer: 'transfer',
};

export interface TransactionFormSubmit {
  kind: TxKind;
  amount: number;
  walletId: string;
  walletTo: string | null;
  categoryId: string | null;
  occurredAt: number;
  localDate: string;
  note: string | null;
}

export function TransactionForm({
  mode,
  initial,
  onSubmit,
  onDelete,
}: {
  mode: 'create' | 'edit';
  initial?: Transaction;
  onSubmit: (value: TransactionFormSubmit) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const today = useLedger((state) => state.today);
  const wallets = useLedger((state) => state.wallets);
  const categories = useLedger((state) => state.categories);
  const error = useLedger((state) => state.error);
  const insets = useSafeAreaInsets();

  const tunai = wallets.find((wallet) => wallet.kind === 'tunai')?.id ?? 'tunai';
  const saldo = wallets.find((wallet) => wallet.kind === 'saldo')?.id ?? 'saldo_aplikasi';

  const [kind, setKind] = useState<TxKind>(initial?.kind ?? 'income');
  const [digits, setDigits] = useState(initial ? String(initial.amount) : '');
  const [walletId, setWalletId] = useState(initial?.walletId ?? saldo);
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [date, setDate] = useState(initial?.localDate ?? today);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amount = digits ? Number(digits) : 0;
  const visibleCategories = useMemo(
    () => categories.filter((category) => category.direction === (kind === 'income' ? 'in' : 'out')),
    [categories, kind],
  );

  const changeKind = (next: TxKind) => {
    setKind(next);
    setFailure(null);
    if (next === 'transfer') {
      setWalletId(saldo);
      setCategoryId(null);
      return;
    }
    setWalletId(next === 'income' ? saldo : tunai);
    const stillValid = categories.some(
      (category) =>
        category.id === categoryId &&
        category.direction === (next === 'income' ? 'in' : 'out'),
    );
    if (!stillValid) setCategoryId(null);
  };

  const changeDate = (next: string) => {
    setDate(next < today ? next : today);
  };

  const submit = async () => {
    if (amount <= 0) {
      setFailure('Nominal masih kosong. Isi dulu angkanya.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setSaving(true);
    setFailure(null);
    try {
      const tz = tzOffsetMinutesNow(Date.now());
      const occurredAt =
        date === today ? Date.now() : epochFromLocal(date, 12, 0, tz);

      await onSubmit({
        kind,
        amount,
        walletId: kind === 'transfer' ? saldo : walletId,
        walletTo: kind === 'transfer' ? tunai : null,
        categoryId: kind === 'transfer' ? null : categoryId,
        occurredAt,
        localDate: date,
        note: note.trim() ? note.trim() : null,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Gagal menyimpan. Coba lagi.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (mode === 'edit') {
      Alert.alert('Tutup tanpa menyimpan?', 'Perubahan akan hilang.', [
        { text: 'Lanjut isi', style: 'cancel' },
        { text: 'Tutup', style: 'destructive', onPress: () => router.back() },
      ]);
      return;
    }
    router.back();
  };

  const confirmDelete = () => {
    if (!onDelete) return;
    Alert.alert('Hapus transaksi ini?', 'Nominal dan saldo akan dikembalikan seperti sebelumnya.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void onDelete().catch((error: unknown) => {
            setFailure(error instanceof Error ? error.message : 'Gagal menghapus.');
          });
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <IconButton label="Tutup" onPress={close}>
        
          <Ionicons name="close" size={24} color={colors.text} />
        </IconButton>
        <AppText variant="heading" style={styles.headerTitle}>
          {mode === 'create' ? 'Catat transaksi' : 'Edit transaksi'}
        </AppText>
        {mode === 'edit' ? (
          <IconButton label="Hapus transaksi" onPress={confirmDelete}>
            <Ionicons name="trash-outline" size={22} color={colors.expense} />
          </IconButton>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Segmented options={KIND_OPTIONS} value={kind} onChange={changeKind} />

        {kind === 'transfer' ? (
          <Card style={styles.transferNote}>
            <AppText variant="micro" tone="dim">
              CAIRKAN
            </AppText>
            <View style={styles.transferRow}>
              <AppText variant="body">Saldo Aplikasi</AppText>
              <Ionicons name="arrow-forward" size={18} color={colors.transfer} />
              <AppText variant="body">Tunai</AppText>
            </View>
            <AppText variant="caption" tone="muted">
              Pindah uang tidak dihitung sebagai pemasukan baru, jadi untung tidak berubah.
            </AppText>
          </Card>
        ) : null}

        <AmountDisplay digits={digits} tone={TONE[kind]} />

        <Keypad
          onDigit={(digit) => setDigits((current) => appendDigit(current, digit))}
          onBackspace={() => setDigits((current) => removeDigit(current))}
          onClear={() => setDigits('')}
        />

        {kind !== 'transfer' ? (
          <>
            <SectionLabel>KATEGORI</SectionLabel>
            <View style={styles.chips}>
              {visibleCategories.map((category: Category) => (
                <Chip
                  key={category.id}
                  label={category.name}
                  icon={category.icon}
                  tone={kind === 'income' ? 'income' : 'expense'}
                  selected={categoryId === category.id}
                  onPress={() =>
                    setCategoryId((current) => (current === category.id ? null : category.id))
                  }
                />
              ))}
            </View>

            <SectionLabel>DOMPET</SectionLabel>
            <View style={styles.chips}>
              {wallets.map((wallet) => (
                <Chip
                  key={wallet.id}
                  label={wallet.name}
                  selected={walletId === wallet.id}
                  onPress={() => setWalletId(wallet.id)}
                />
              ))}
            </View>
          </>
        ) : null}

        <SectionLabel>TANGGAL</SectionLabel>
        <DateStepper date={date} today={today} onChange={changeDate} />

        <NoteInput value={note} onChange={setNote} />

        {failure ?? error ? <ErrorNote message={failure ?? error ?? ''} /> : null}

        {mode === 'create' ? (
          <AppText variant="caption" tone="dim">
            Tanpa catatan, transaksi tetap tersimpan dengan nama kategorinya.
          </AppText>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button
          label={mode === 'create' ? 'Simpan' : 'Simpan perubahan'}
          onPress={() => void submit()}
          disabled={amount <= 0 || saving}
          loading={saving}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  headerTitle: { flex: 1 },
  headerSpacer: { width: 44 },
  scroll: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.xxl,
    gap: space.lg,
  },
  transferNote: { gap: space.sm },
  transferRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  footer: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: space.sm,
  },
});
