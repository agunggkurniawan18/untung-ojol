import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatRupiah, parseRupiahText, sumRupiah } from '../../core/money';
import { formatDayLabel } from '../../core/period';
import type { Category, ScanDraft } from '../../core/types';
import { useScan } from '../../state/scan';
import { describeError, useLedger } from '../../state/store';
import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorNote,
  IconButton,
  Screen,
} from '../../ui/primitives';
import { colors, radius, space, type as typeScale } from '../../ui/theme';

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** Device-local clock of an instant; pure, so it is safe to run while rendering. */
function formatClock(epochMs: number): string {
  const at = new Date(epochMs);
  return `${pad2(at.getHours())}:${pad2(at.getMinutes())}`;
}

function categoryLabel(categories: Category[], id: string | null): string {
  if (!id) return 'Tanpa kategori';
  return categories.find((category) => category.id === id)?.name ?? 'Tanpa kategori';
}

export default function KonfirmasiScanScreen() {
  const drafts = useScan((state) => state.drafts);
  const source = useScan((state) => state.source);
  const toggle = useScan((state) => state.toggle);
  const setAll = useScan((state) => state.setAll);
  const update = useScan((state) => state.update);
  const reset = useScan((state) => state.reset);

  const categories = useLedger((state) => state.categories);
  const today = useLedger((state) => state.today);
  const addTransactions = useLedger((state) => state.addTransactions);

  const insets = useSafeAreaInsets();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [amountEdits, setAmountEdits] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selected = useMemo(
    () => drafts.filter((draft) => draft.selected && draft.amount > 0),
    [drafts],
  );
  const selectedTotal = useMemo(
    () => sumRupiah(selected.map((draft) => draft.amount)),
    [selected],
  );

  const changeAmount = (draft: ScanDraft, text: string) => {
    setAmountEdits((previous) => ({ ...previous, [draft.id]: text }));
    const parsed = parseRupiahText(text);
    if (parsed === null) return;
    const amount = Math.abs(Math.round(parsed));
    if (amount <= 0) return;
    update(draft.id, { amount });
    // Baris yang tadinya tidak terbaca langsung bisa dicentang setelah nominalnya dibetulkan.
    if (draft.errors.length > 0 && !draft.selected && draft.duplicateOf === null) {
      toggle(draft.id);
    }
  };

  const save = async () => {
    if (saving || selected.length === 0) return;
    setSaving(true);
    setFailure(null);
    try {
      await addTransactions(
        selected.map((draft) => ({
          kind: draft.kind,
          amount: draft.amount,
          walletId: draft.kind === 'income' ? 'saldo_aplikasi' : 'tunai',
          categoryId: draft.categoryId,
          occurredAt: draft.occurredAt,
          localDate: draft.localDate,
          note: draft.title,
          source: source === 'receipt' ? ('scan_receipt' as const) : ('scan_screenshot' as const),
          externalRef: draft.externalRef,
        })),
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reset();
      router.dismissTo('/');
    } catch (error) {
      setFailure(describeError(error));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSaving(false);
    }
  };

  if (drafts.length === 0) {
    return (
      <Screen>
        <View style={styles.header}>
          <IconButton label="Kembali" onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </IconButton>
        </View>
        <EmptyState
          icon="🧾"
          title="Tidak ada draf scan"
          body="Pilih screenshot riwayat atau foto struk dulu, lalu periksa hasilnya di sini."
          action={
            <Button label="Buka scan" onPress={() => router.replace('/scan')} />
          }
        />
      </Screen>
    );
  }

  return (
    <Screen scroll={false} style={styles.body}>
      <View style={styles.head}>
        <View style={styles.header}>
          <IconButton label="Kembali" onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </IconButton>
          <View style={styles.flex}>
            <AppText variant="micro" tone="dim">
              {source === 'receipt' ? 'KONFIRMASI STRUK' : 'KONFIRMASI SCAN'}
            </AppText>
            <AppText variant="title">Periksa hasil scan</AppText>
          </View>
        </View>
        <AppText variant="caption" tone="muted">
          {`${drafts.length} draf · ${selected.length} dipilih · ${formatRupiah(selectedTotal)}`}
        </AppText>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.bulkRow}>
          <Chip label="Pilih semua" onPress={() => setAll(true)} />
          <Chip label="Kosongkan" onPress={() => setAll(false)} />
        </View>

        {drafts.map((draft) => {
          const timeLabel = `${formatDayLabel(draft.localDate, today)} · ${formatClock(
            draft.occurredAt,
          )}`;
          const amountText =
            amountEdits[draft.id] ?? (draft.amount > 0 ? String(draft.amount) : '');

          return (
            <DraftCard
              key={draft.id}
              draft={draft}
              categories={categories}
              timeLabel={timeLabel}
              categoryName={categoryLabel(categories, draft.categoryId)}
              amountText={amountText}
              expanded={expandedId === draft.id}
              onToggleExpand={() =>
                setExpandedId((current) => (current === draft.id ? null : draft.id))
              }
              onToggleSelect={() => toggle(draft.id)}
              onChangeAmount={(text) => changeAmount(draft, text)}
              onPickCategory={(category) => update(draft.id, { categoryId: category.id })}
            />
          );
        })}

        <AppText variant="caption" tone="dim">
          Baris yang salah baca bisa dibetulkan nominal dan kategorinya. Yang tidak dicentang tidak
          akan disimpan.
        </AppText>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        {failure ? <ErrorNote message={failure} /> : null}
        {selected.length === 0 && drafts.length > 0 ? (
          <AppText variant="caption" tone="muted">
            Tidak ada yang dipilih. Baris bertanda “Sudah tercatat” tidak dicentang otomatis —
            centang manual kalau memang transaksi baru, atau ketuk barisnya untuk membetulkan.
          </AppText>
        ) : null}
        <View style={styles.footerSummary}>
          <AppText variant="caption" tone="muted">
            {`${selected.length} dari ${drafts.length} draf dipilih`}
          </AppText>
          <AppText variant="number">{formatRupiah(selectedTotal)}</AppText>
        </View>
        <Button
          label={`Simpan ${selected.length} transaksi`}
          onPress={() => void save()}
          disabled={selected.length === 0 || saving}
          loading={saving}
        />
      </View>
    </Screen>
  );
}

function DraftCard({
  draft,
  categories,
  timeLabel,
  categoryName,
  amountText,
  expanded,
  onToggleExpand,
  onToggleSelect,
  onChangeAmount,
  onPickCategory,
}: {
  draft: ScanDraft;
  categories: Category[];
  timeLabel: string;
  categoryName: string;
  amountText: string;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleSelect: () => void;
  onChangeAmount: (text: string) => void;
  onPickCategory: (category: Category) => void;
}) {
  const unreadable = draft.errors.length > 0;
  const recorded = draft.duplicateOf !== null;
  const selectable = !unreadable;
  const tone = draft.kind === 'income' ? colors.income : colors.expense;
  const direction = draft.kind === 'income' ? 'in' : 'out';
  const options = categories.filter((category) => category.direction === direction);
  const preview = parseRupiahText(amountText) ?? 0;

  return (
    <Card style={[styles.draft, draft.selected && styles.draftSelected]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${draft.title}, ${unreadable ? 'nominal tidak terbaca' : formatRupiah(draft.amount)}`}
        accessibilityState={{ expanded }}
        accessibilityHint="Ketuk untuk membuka editor nominal dan kategori"
        onPress={onToggleExpand}
        style={styles.row}
      >
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Pilih ${draft.title || 'draf'}`}
          accessibilityState={{ checked: draft.selected, disabled: !selectable }}
          onPress={onToggleSelect}
          disabled={!selectable}
          hitSlop={10}
          style={[
            styles.checkbox,
            draft.selected && styles.checkboxOn,
            !selectable && styles.checkboxDisabled,
          ]}
        >
          {draft.selected ? <Ionicons name="checkmark" size={16} color={colors.accentInk} /> : null}
        </Pressable>

        <View style={styles.flex}>
          <AppText variant="body" numberOfLines={1}>
            {draft.title}
          </AppText>
          <AppText variant="caption" tone="dim" numberOfLines={1}>
            {`${timeLabel} · ${categoryName}`}
          </AppText>
        </View>

        <View style={styles.amountCol}>
          <AppText style={[typeScale.number, { color: unreadable ? colors.textDim : tone }]}>
            {unreadable ? '—' : formatRupiah(draft.amount)}
          </AppText>
          {recorded ? (
            <View style={styles.badge}>
              <AppText variant="micro" tone="dim">
                Sudah tercatat
              </AppText>
            </View>
          ) : null}
        </View>
      </Pressable>

      {unreadable ? (
        <AppText variant="caption" tone="expense">
          {`${draft.errors.join(' · ')}. Ketuk baris ini untuk membetulkan nominalnya.`}
        </AppText>
      ) : null}

      {expanded ? (
        <View style={styles.editor}>
          <View style={styles.editorRow}>
            <AppText variant="micro" tone="dim">
              NOMINAL
            </AppText>
            <AppText variant="caption" tone="muted">
              {formatRupiah(preview)}
            </AppText>
          </View>
          <TextInput
            value={amountText}
            onChangeText={onChangeAmount}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="0"
            placeholderTextColor={colors.textDim}
            selectTextOnFocus
            maxLength={12}
            accessibilityLabel={`Nominal ${draft.title}`}
            style={styles.amountInput}
          />

          <AppText variant="micro" tone="dim">
            KATEGORI
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            keyboardShouldPersistTaps="handled"
          >
            {options.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                icon={category.icon}
                selected={draft.categoryId === category.id}
                tone={draft.kind === 'income' ? 'income' : 'expense'}
                onPress={() => onPickCategory(category)}
              />
            ))}
          </ScrollView>

          {draft.warnings.length > 0 ? (
            <AppText variant="caption" tone="dim">
              {draft.warnings.join(' · ')}
            </AppText>
          ) : null}

          {recorded ? (
            <AppText variant="caption" tone="dim">
              Baris ini sudah ada di catatanmu. Biarkan tidak dicentang, atau centang kalau memang
              transaksi berbeda.
            </AppText>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 0, paddingTop: space.md, gap: space.md },
  head: { paddingHorizontal: space.xl, gap: space.xs },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  list: { flex: 1 },
  scroll: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.md },
  bulkRow: { flexDirection: 'row', gap: space.sm },
  draft: { gap: space.sm },
  draftSelected: { borderColor: colors.borderStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkboxDisabled: { opacity: 0.4 },
  amountCol: { alignItems: 'flex-end', gap: space.xs, maxWidth: '45%' },
  badge: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  editor: { gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  editorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amountInput: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgElevated,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  chips: { flexDirection: 'row', gap: space.sm, paddingRight: space.lg },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bgElevated,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.sm,
  },
  footerSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
