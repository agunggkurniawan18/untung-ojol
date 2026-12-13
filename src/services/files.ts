import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

export async function shareJsonFile(fileName: string, contents: string): Promise<void> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('Penyimpanan sementara tidak tersedia.');

  const uri = `${directory}${fileName}`;
  await FileSystem.writeAsStringAsync(uri, contents, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/json',
    dialogTitle: 'Simpan cadangan Untung Ojol',
    UTI: 'public.json',
  });
}

export async function shareBinaryFile(
  fileName: string,
  base64: string,
  mimeType: string,
): Promise<void> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('Penyimpanan sementara tidak tersedia.');

  const uri = `${directory}${fileName}`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  }

  await Sharing.shareAsync(uri, {
    mimeType,
    dialogTitle: 'Simpan file Untung Ojol',
  });
}

export async function pickJsonFile(): Promise<{ text: string; name: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) return null;
  const asset = result.assets?.[0];
  if (!asset?.uri) return null;

  const text = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  return { text, name: asset.name ?? 'file.json' };
}
