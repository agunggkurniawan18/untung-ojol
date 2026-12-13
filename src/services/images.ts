import * as ImageManipulator from 'expo-image-manipulator';
import { SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PickSource = 'screenshot' | 'receipt' | 'receipt_gallery';

export interface PreparedImage {
  base64: string;
  mimeType: string;
  /** Local file of the downscaled image; on-device OCR reads this directly. */
  uri: string;
}

export async function pickImage(source: PickSource): Promise<string | null> {
  if (source === 'receipt') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Izin kamera belum diberikan. Aktifkan di pengaturan HP.');
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 1,
      allowsEditing: false,
    });
    return result.canceled ? null : (result.assets?.[0]?.uri ?? null);
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: false,
  });
  return result.canceled ? null : (result.assets?.[0]?.uri ?? null);
}

/** Downscales before upload: screenshots are huge and the model does not need the pixels. */
export async function prepareImage(uri: string): Promise<PreparedImage> {
  const context = ImageManipulator.ImageManipulator.manipulate(uri);
  context.resize({ width: 1440 });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    compress: 0.85,
    format: SaveFormat.JPEG,
    base64: true,
  });

  if (!saved.base64) throw new Error('Gambar tidak bisa dibaca. Coba pilih gambar lain.');
  return { base64: saved.base64, mimeType: 'image/jpeg', uri: saved.uri };
}
