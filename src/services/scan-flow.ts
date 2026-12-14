import { markDuplicates } from '../core/scan/dedupe';
import { normalizeScanRows } from '../core/scan/normalize';
import type { Category, ScanDraft, ScanProvider, Transaction } from '../core/types';
import { readImageOnDevice } from './ocr';
import { ScanError, buildPrompt, extractTransactions } from './scan-ai';
import { pickImage, prepareImage, type PickSource } from './images';
import { getApiKey } from './secrets';

/** The two shapes of image the app can read. Konfirmasi scan labels the saved rows with it. */
export type ScanFlowSource = 'screenshot' | 'receipt';

export interface ScanFlowContext {
  today: string;
  tzOffsetMinutes: number;
  categories: Category[];
  /** Already-stored rows, used to flag duplicates before the driver sees the list. */
  transactions: Transaction[];
  provider: ScanProvider;
  geminiModel: string;
  deepseekModel: string;
  openrouterModel: string;
}

export type ScanStage = 'prepare' | 'read';

export interface ScanFlowOptions {
  /** Lets the screen say what is happening instead of showing a silent spinner. */
  onStage?: (stage: ScanStage) => void;
}

export interface ScanFlowResult {
  drafts: ScanDraft[];
  source: ScanFlowSource;
}

const EMPTY_MESSAGE: Record<ScanFlowSource, string> = {
  screenshot:
    'Tidak ada transaksi yang terbaca di screenshot ini. Pastikan nominal dan tanggal terlihat jelas, lalu coba gambar lain.',
  receipt:
    'Struk ini tidak terbaca. Pastikan seluruh struk masuk ke foto dan nominal totalnya terlihat, lalu coba lagi.',
};

const FALLBACK_MESSAGE = 'Scan gagal. Coba lagi.';

const ON_DEVICE_EMPTY =
  'Tidak ada nominal yang terbaca di gambar ini. Coba screenshot yang lebih tajam, atau ketik transaksinya manual.';

const ON_DEVICE_FAILED =
  'Pembacaan di HP gagal. Coba lagi dengan gambar lain, atau pakai provider lain di Pengaturan.';

function sourceOf(pick: PickSource): ScanFlowSource {
  return pick === 'screenshot' ? 'screenshot' : 'receipt';
}

/** Keeps every failure the screen has to explain a ScanError with its code intact. */
async function guarded<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (error instanceof ScanError) throw error;
    const message = error instanceof Error && error.message ? error.message : FALLBACK_MESSAGE;
    throw new ScanError('bad_response', message);
  }
}

/**
 * Pick an image → downscale it → read the key → ask the vision model → normalise the rows
 * → flag duplicates. Returns `null` when the driver backed out of the picker (nothing
 * happened, nothing is stored). Every other failure is a `ScanError` with a message the
 * screen can show as-is.
 */
export async function runScanFlow(
  pick: PickSource,
  ctx: ScanFlowContext,
  options: ScanFlowOptions = {},
): Promise<ScanFlowResult | null> {
  const source = sourceOf(pick);

  const uri = await guarded(() => pickImage(pick));
  if (!uri) return null;

  options.onStage?.('prepare');
  const image = await guarded(() => prepareImage(uri));

  options.onStage?.('read');

  let rows;
  if (ctx.provider === 'ondevice') {
    try {
      const ocr = await readImageOnDevice(image.uri, { source, today: ctx.today });
      rows = ocr.rows;
      // Kept for the diagnostics line on the scan screen: 0 lines means the OCR
      // engine returned nothing, which is a different problem from a bad parse.
      options.onStage?.('read');
      if (ocr.lines.length === 0) {
        throw new ScanError(
          'empty',
          'OCR tidak menemukan teks sama sekali di gambar ini. Coba screenshot yang lebih tajam atau lebih besar.',
        );
      }
    } catch (error) {
      if (error instanceof ScanError) throw error;
      const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
      throw new ScanError('bad_response', `${ON_DEVICE_FAILED}${detail}`);
    }
    if (rows.length === 0) throw new ScanError('empty', ON_DEVICE_EMPTY);
  } else {
    const apiKey = await getApiKey(ctx.provider);
    if (!apiKey) {
      throw new ScanError('no_key', 'API key scan belum diisi. Buka Pengaturan untuk mengisinya.');
    }

    rows = await guarded(() =>
      extractTransactions({
        provider: ctx.provider,
        apiKey,
        model:
          ctx.provider === 'deepseek'
            ? ctx.deepseekModel
            : ctx.provider === 'openrouter'
              ? ctx.openrouterModel
              : ctx.geminiModel,
        imageBase64: image.base64,
        mimeType: image.mimeType,
        prompt: buildPrompt({
          today: ctx.today,
          tzOffsetMinutes: ctx.tzOffsetMinutes,
          categoryNames: ctx.categories.map((category) => category.name),
          source,
        }),
      }),
    );

    if (rows.length === 0) throw new ScanError('empty', EMPTY_MESSAGE[source]);
  }

  const drafts = normalizeScanRows(rows, {
    today: ctx.today,
    tzOffsetMinutes: ctx.tzOffsetMinutes,
    categories: ctx.categories,
  });

  return { drafts: markDuplicates(drafts, ctx.transactions), source };
}
