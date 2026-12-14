import type { ScanDraft, Transaction } from '../types';

export function normalizeTitleForMatch(title: string | null | undefined): string {
  return (title ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Falls back on day + kind + amount + title, but the instant is part of the signature:
 * a driver can legitimately take two Rp 12.500 GoRide orders on the same day, and those
 * must not be treated as the same transaction. Re-scanning the same screenshot still
 * matches, because the rows carry the same occurredAt.
 */
function signatureOf(part: {
  localDate: string;
  kind: string;
  amount: number;
  title: string | null;
  occurredAt: number;
}): string | null {
  const title = normalizeTitleForMatch(part.title);
  if (!title) return null;
  const minute = Math.floor(part.occurredAt / 60_000);
  return `${part.localDate}|${part.kind}|${Math.round(part.amount)}|${title}|${minute}`;
}

/**
 * A draft is a duplicate when it carries an external_ref we already stored, or when
 * the day, kind, amount and title all match a stored transaction. Duplicates stay in
 * the list (the driver can see why) but come back unselected.
 */
export function markDuplicates(drafts: ScanDraft[], existing: Transaction[]): ScanDraft[] {
  const byRef = new Map<string, string>();
  const bySignature = new Map<string, string>();

  for (const tx of existing) {
    if (tx.externalRef) byRef.set(tx.externalRef, tx.id);
    const signature = signatureOf({
      localDate: tx.localDate,
      kind: tx.kind,
      amount: tx.amount,
      title: tx.note,
      occurredAt: tx.occurredAt,
    });
    if (signature && !bySignature.has(signature)) bySignature.set(signature, tx.id);
  }

  return drafts.map((draft) => {
    let duplicateOf: string | null = null;
    if (draft.externalRef) duplicateOf = byRef.get(draft.externalRef) ?? null;

    const signature = signatureOf({
      localDate: draft.localDate,
      kind: draft.kind,
      amount: draft.amount,
      title: draft.title,
      occurredAt: draft.occurredAt,
    });

    if (!duplicateOf && signature) duplicateOf = bySignature.get(signature) ?? null;

    if (!duplicateOf) {
      if (draft.externalRef) byRef.set(draft.externalRef, draft.id);
      if (signature) bySignature.set(signature, draft.id);
      return draft;
    }

    return { ...draft, duplicateOf, selected: false };
  });
}

export function countSelected(drafts: ScanDraft[]): number {
  return drafts.filter((draft) => draft.selected).length;
}

export function selectedToTransactions(
  drafts: ScanDraft[],
  build: (draft: ScanDraft) => Omit<Transaction, 'id' | 'createdAt'>,
): Omit<Transaction, 'id' | 'createdAt'>[] {
  return drafts.filter((draft) => draft.selected && draft.amount > 0).map(build);
}
