import * as SecureStore from 'expo-secure-store';

import type { ScanProvider } from '../core/types';

const KEYS: Partial<Record<ScanProvider, string>> = {
  gemini: 'untung_ojol_gemini_key',
  deepseek: 'untung_ojol_deepseek_key',
  openrouter: 'untung_ojol_openrouter_key',
};

export async function getApiKey(provider: ScanProvider = 'gemini'): Promise<string | null> {
  const slot = KEYS[provider];
  if (!slot) return null;
  try {
    const value = await SecureStore.getItemAsync(slot);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

export async function setApiKey(provider: ScanProvider, value: string | null): Promise<void> {
  const slot = KEYS[provider];
  if (!slot) return;
  if (!value || !value.trim()) {
    await SecureStore.deleteItemAsync(slot);
    return;
  }
  await SecureStore.setItemAsync(slot, value.trim());
}

export function maskKey(value: string | null): string {
  if (!value) return 'Belum diisi';
  if (value.length <= 8) return '••••';
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}
