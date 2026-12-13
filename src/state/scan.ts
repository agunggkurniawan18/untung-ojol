import { create } from 'zustand';

import type { ScanDraft } from '../core/types';

interface ScanState {
  drafts: ScanDraft[];
  source: 'screenshot' | 'receipt';
  setDrafts: (drafts: ScanDraft[], source: 'screenshot' | 'receipt') => void;
  toggle: (id: string) => void;
  update: (id: string, patch: Partial<Pick<ScanDraft, 'amount' | 'categoryId' | 'title'>>) => void;
  reset: () => void;
}

export const useScan = create<ScanState>((set) => ({
  drafts: [],
  source: 'screenshot',
  setDrafts: (drafts, source) => set({ drafts, source }),
  toggle: (id) =>
    set((state) => ({
      drafts: state.drafts.map((draft) =>
        draft.id === id && draft.errors.length === 0
          ? { ...draft, selected: !draft.selected }
          : draft,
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
