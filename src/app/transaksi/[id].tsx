import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useLedger } from '../../state/store';
import { Button, EmptyState, IconButton, Screen } from '../../ui/primitives';
import { TransactionForm } from '../../ui/transaction-form';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../ui/theme';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const transactions = useLedger((state) => state.transactions);
  const editTransaction = useLedger((state) => state.editTransaction);
  const removeTransaction = useLedger((state) => state.removeTransaction);

  const transaction = transactions.find((row) => row.id === id);

  if (!transaction) {
    return (
      <Screen>
        <View style={styles.header}>
          <IconButton label="Kembali" onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </IconButton>
        </View>
        <EmptyState
          icon="🔎"
          title="Transaksi tidak ditemukan"
          body="Mungkin sudah dihapus. Kembali ke riwayat untuk melihat catatan terbaru."
          action={<Button label="Kembali" variant="secondary" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  return (
    <TransactionForm
      mode="edit"
      initial={transaction}
      onSubmit={async (value) => {
        await editTransaction(transaction.id, {
          kind: value.kind,
          amount: value.amount,
          walletId: value.walletId,
          walletTo: value.walletTo,
          categoryId: value.categoryId,
          occurredAt: value.occurredAt,
          localDate: value.localDate,
          note: value.note,
        });
        router.back();
      }}
      onDelete={async () => {
        await removeTransaction(transaction.id);
        router.back();
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', paddingHorizontal: 8, paddingTop: 8 },
});
