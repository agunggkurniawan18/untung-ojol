import * as SecureStore from 'expo-secure-store';

const API_KEY = 'untung_ojol_gemini_key';

export async function getApiKey(): Promise<string | null> {
  try {
    const value = await SecureStore.getItemAsync(API_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

export async function setApiKey(value: string | null): Promise<void> {
  if (!value || !value.trim()) {
    await SecureStore.deleteItemAsync(API_KEY);
    return;
  }
  await SecureStore.setItemAsync(API_KEY, value.trim());
}

export function maskKey(value: string | null): string {
  if (!value) return 'Belum diisi';
  if (value.length <= 8) return '••••';
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}
