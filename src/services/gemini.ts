import type { ScannedRow } from '../core/types';

export type ScanFailureCode = 'no_key' | 'auth' | 'rate' | 'network' | 'bad_response' | 'empty';

export class ScanError extends Error {
  code: ScanFailureCode;

  constructor(code: ScanFailureCode, message: string) {
    super(message);
    this.name = 'ScanError';
    this.code = code;
  }
}

export interface ExtractRequest {
  apiKey: string;
  model: string;
  imageBase64: string;
  mimeType: string;
  today: string;
  tzOffsetMinutes: number;
  categoryNames: string[];
  source: 'screenshot' | 'receipt';
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    transactions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          date: { type: 'STRING' },
          time: { type: 'STRING' },
          amount: { type: 'INTEGER' },
          direction: { type: 'STRING', enum: ['income', 'expense'] },
          title: { type: 'STRING' },
          order_id: { type: 'STRING' },
          confidence: { type: 'NUMBER' },
        },
        required: ['amount', 'direction', 'title'],
      },
    },
  },
  required: ['transactions'],
} as const;

function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

export function buildPrompt(request: Omit<ExtractRequest, 'apiKey' | 'model' | 'imageBase64' | 'mimeType'>): string {
  const subject =
    request.source === 'receipt'
      ? 'foto struk belanja/bensin/servis dari driver ojek online Indonesia'
      : 'screenshot riwayat transaksi aplikasi ojek online Indonesia (Gojek, Grab, Maxim, inDrive, ShopeeFood)';

  return [
    `Kamu membaca ${subject}.`,
    'Keluarkan setiap transaksi yang terlihat sebagai data terstruktur.',
    '',
    `Hari ini: ${request.today}. Zona waktu pengguna: UTC${offsetLabel(request.tzOffsetMinutes)}.`,
    'Aturan:',
    '- amount: bilangan bulat rupiah tanpa titik/koma (contoh "Rp 12.500" menjadi 12500).',
    '- direction: "income" untuk pendapatan driver (order, tip, bonus, insentif); "expense" untuk pengeluaran atau potongan (bensin, parkir, komisi, biaya layanan, denda, setoran).',
    '- date: format YYYY-MM-DD. Pakai tanggal yang tertulis. Kalau tidak ada tanggal, pakai hari ini.',
    '- time: format HH:mm 24 jam. Kalau tidak ada, kosongkan string.',
    '- title: teks singkat yang tertulis (misal "GoRide", "GoFood", "Pertalite", "Parkir").',
    '- order_id: nomor/ID order bila terlihat, kalau tidak kosongkan string.',
    '- confidence: 0 sampai 1, seberapa yakin kamu dengan baris itu.',
    `- Kategori yang dikenal aplikasi (untuk referensi, jangan dikembalikan): ${request.categoryNames.join(', ')}.`,
    '',
    'Jangan mengarang transaksi. Kalau gambar tidak terbaca atau tidak ada transaksi, kembalikan array kosong.',
  ].join('\n');
}

function endpoint(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
}

async function post(request: ExtractRequest, withSchema: boolean): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    return await fetch(endpoint(request.model), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': request.apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: buildPrompt(request) },
              { inline_data: { mime_type: request.mimeType, data: request.imageBase64 } },
            ],
          },
        ],
        generationConfig: withSchema
          ? {
              temperature: 0.1,
              responseMimeType: 'application/json',
              responseSchema: RESPONSE_SCHEMA,
            }
          : { temperature: 0.1 },
      }),
    });
  } finally {
    clearTimeout(timeout);
  }
}

function textFromResponse(payload: unknown): string {
  const candidates = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
    .candidates;
  const parts = candidates?.[0]?.content?.parts ?? [];
  return parts.map((part) => part.text ?? '').join('').trim();
}

function parseRows(text: string): ScannedRow[] {
  const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/[[{][\s\S]*[\]}]/);
    if (!match) throw new ScanError('bad_response', 'Jawaban scan tidak bisa dibaca. Coba lagi.');
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      throw new ScanError('bad_response', 'Jawaban scan tidak bisa dibaca. Coba lagi.');
    }
  }

  const rows = Array.isArray(parsed)
    ? parsed
    : (parsed as { transactions?: unknown }).transactions;

  if (!Array.isArray(rows)) {
    throw new ScanError('bad_response', 'Jawaban scan tidak sesuai format. Coba lagi.');
  }

  return rows.filter((row): row is ScannedRow => typeof row === 'object' && row !== null);
}

/**
 * Sends one image to the vision model and returns raw rows. Parsing rules live in the
 * pure core; this adapter only talks HTTP and keeps API drift from breaking scanning.
 */
export async function extractTransactions(request: ExtractRequest): Promise<ScannedRow[]> {
  if (!request.apiKey) {
    throw new ScanError('no_key', 'API key scan belum diisi. Buka Pengaturan untuk mengisinya.');
  }

  let response: Response;
  try {
    response = await post(request, true);
    if (response.status === 400) {
      // The schema may be rejected after an API change; retry once as plain text.
      response = await post(request, false);
    }
  } catch (error) {
    if (error instanceof ScanError) throw error;
    throw new ScanError('network', 'Tidak ada koneksi. Sambungkan internet lalu coba lagi.');
  }

  if (response.status === 401 || response.status === 403) {
    throw new ScanError('auth', 'API key ditolak. Periksa lagi di Pengaturan.');
  }
  if (response.status === 429) {
    throw new ScanError('rate', 'Kuota scan sedang penuh. Coba lagi beberapa saat.');
  }
  if (!response.ok) {
    throw new ScanError('bad_response', `Layanan scan menolak permintaan (${response.status}).`);
  }

  const payload = await response.json().catch(() => null);
  if (!payload) throw new ScanError('bad_response', 'Jawaban scan kosong. Coba lagi.');

  return parseRows(textFromResponse(payload));
}
