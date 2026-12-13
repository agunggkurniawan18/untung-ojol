import type { Category, Transaction } from '../core/types';
import { colors } from '../ui/theme';

export function categoryName(categories: Category[], id: string | null): string {
  if (!id) return 'Tanpa kategori';
  return categories.find((category) => category.id === id)?.name ?? 'Tanpa kategori';
}

export function categoryIcon(categories: Category[], id: string | null): string {
  if (!id) return '•';
  return categories.find((category) => category.id === id)?.icon ?? '•';
}

export function transactionTitle(transaction: Transaction, categories: Category[]): string {
  if (transaction.kind === 'transfer') return 'Cairkan ke Tunai';
  const note = transaction.note?.trim();
  if (note) return note;
  return categoryName(categories, transaction.categoryId);
}

export function transactionSubtitle(transaction: Transaction, categories: Category[]): string {
  if (transaction.kind === 'transfer') return 'Saldo Aplikasi → Tunai';
  return categoryName(categories, transaction.categoryId);
}

export function amountTone(kind: Transaction['kind']): string {
  if (kind === 'income') return colors.income;
  if (kind === 'expense') return colors.expense;
  return colors.transfer;
}

export function signedAmount(transaction: Transaction): number {
  if (transaction.kind === 'income') return transaction.amount;
  return -transaction.amount;
}
