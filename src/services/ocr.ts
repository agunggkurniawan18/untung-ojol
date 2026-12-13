import { recognizeText } from '@infinitered/react-native-mlkit-text-recognition';

import { linesFromBlocks, rowsFromOcr, type OcrBlockLike, type OcrLine } from '../core/scan/ocr';
import type { ScannedRow } from '../core/types';

export interface OcrResult {
  lines: OcrLine[];
  rows: ScannedRow[];
}

/**
 * Reads text on the device with ML Kit. No network, no key, no account: the image never
 * leaves the phone. Accuracy depends on the screenshot; the driver still confirms every row.
 */
export async function readImageOnDevice(
  uri: string,
  options: { source: 'screenshot' | 'receipt'; today: string },
): Promise<OcrResult> {
  const result = await recognizeText(uri);
  const blocks = (result?.blocks ?? []) as unknown as OcrBlockLike[];
  const lines = linesFromBlocks(blocks);
  return { lines, rows: rowsFromOcr(lines, options) };
}
