import { router } from 'expo-router';

import { useLedger } from '../state/store';
import { TransactionForm } from '../ui/transaction-form';

export default function EntriScreen() {
  const addTransactions = useLedger((state) => state.addTransactions);

  return (
    <TransactionForm
      mode="create"
      onSubmit={async (value) => {
        await addTransactions([
          {
            kind: value.kind,
            amount: value.amount,
            walletId: value.walletId,
            walletTo: value.walletTo,
            categoryId: value.categoryId,
            occurredAt: value.occurredAt,
            localDate: value.localDate,
            note: value.note,
            source: 'manual',
          },
        ]);
        router.back();
      }}
    />
  );
}
