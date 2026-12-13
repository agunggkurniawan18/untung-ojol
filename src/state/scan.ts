import { create } from 'zustand';

import type { ScanDraft } from '../core/types';

interface ScanState {
  drafts: ScanDraft[];
  source: 'screenshot' | 'receipt';
  setDrafts: (drafts: ScanDraft[], source: 'screenshot' | 'receipt') => void;
  toggle: (id: string) => void;
  setAll: (selected: boolean) => void;
  update: (id: string, patch: Partial<Pick<ScanDraft, 'amount' | 'categoryId' | 'title'>>) => void;
  reset: () => void;
}

/** A row can only be ticked when it is readable and not already recorded. */
export function isSelectable(draft: ScanDraft): boolean {
  return draft.errors.length === 0 && draft.amount > 0 && draft.duplicateOf === null;
}

export const useScan = create<ScanState>((set) => ({
  drafts: [],
  source: 'screenshot',
  setDrafts: (drafts, source) => set({ drafts, source }),
  toggle: (id) =>
    set((state) => ({
      drafts: state.drafts.map((draft) =>
        draft.id === id && draft.errors.length === 0 && draft.amount > 0
          ? { ...draft, selected: !draft.selected }
          : draft,
      ),
    })),
  setAll: (selected) =>
    set((state) => ({
      drafts: state.drafts.map((draft) =>
        selected && isSelectable(draft)
          ? { ...draft, selected: true }
          : { ...draft, selected: false },
      ),
    })),
  update: (id, patch) =>
    set((state) => ({
      drafts: state.drafts.map((draft) =>
        draft.id === id ? { ...draft, ...patch, errors: [] } : draft,
      ),
    })),
  reset: () => set({ drafts: [], source: 'screenshot' }),
}));
